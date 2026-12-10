#!/usr/bin/env python3
"""Clone deploy DB (nhan_db) into local-dev DB (course_schedule_db), then apply V15-V17."""

from __future__ import annotations

import pathlib
import sys
from typing import Any

import psycopg2
import psycopg2.extras

HOST = "ctk629-db.maitrongnhan.site"
PORT = 5433
USER = "nhan"
PASSWORD = "StrongPassword123!"
SRC_DB = "nhan_db"
DST_DB = "course_schedule_db"

MIGRATION_DIR = (
    pathlib.Path(__file__).resolve().parents[1]
    / "backend"
    / "src"
    / "main"
    / "resources"
    / "db"
    / "migration"
)


def connect(dbname: str):
    conn = psycopg2.connect(
        host=HOST,
        port=PORT,
        dbname=dbname,
        user=USER,
        password=PASSWORD,
        connect_timeout=20,
    )
    conn.autocommit = True
    return conn


def terminate_backends(admin_cur, dbname: str) -> None:
    admin_cur.execute(
        """
        SELECT pg_terminate_backend(pid)
        FROM pg_stat_activity
        WHERE datname = %s AND pid <> pg_backend_pid()
        """,
        (dbname,),
    )


def quote_ident(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def fetch_tables(cur) -> list[str]:
    cur.execute(
        """
        SELECT c.relname
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind = 'r'
        ORDER BY c.relname
        """
    )
    return [r[0] for r in cur.fetchall()]


def fetch_sequences(cur) -> list[str]:
    cur.execute(
        """
        SELECT c.relname
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind = 'S'
        ORDER BY c.relname
        """
    )
    return [r[0] for r in cur.fetchall()]


def column_defs(cur, table: str) -> list[str]:
    cur.execute(
        """
        SELECT
            a.attname,
            pg_catalog.format_type(a.atttypid, a.atttypmod) AS typ,
            a.attnotnull,
            pg_get_expr(ad.adbin, ad.adrelid) AS defval
        FROM pg_attribute a
        JOIN pg_class c ON c.oid = a.attrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        LEFT JOIN pg_attrdef ad ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
        WHERE n.nspname = 'public'
          AND c.relname = %s
          AND a.attnum > 0
          AND NOT a.attisdropped
        ORDER BY a.attnum
        """,
        (table,),
    )
    defs: list[str] = []
    for name, typ, notnull, defval in cur.fetchall():
        piece = f"{quote_ident(name)} {typ}"
        if defval is not None:
            piece += f" DEFAULT {defval}"
        if notnull:
            piece += " NOT NULL"
        defs.append(piece)
    return defs


def create_tables(src, dst, tables: list[str]) -> None:
    src_cur = src.cursor()
    dst_cur = dst.cursor()
    for table in tables:
        defs = column_defs(src_cur, table)
        if not defs:
            continue
        ddl = f"CREATE TABLE {quote_ident(table)} (\n  " + ",\n  ".join(defs) + "\n)"
        print(f"  CREATE TABLE {table}")
        dst_cur.execute(ddl)
    src_cur.close()
    dst_cur.close()


def copy_table_data(src, dst, table: str) -> int:
    # Named cursors need a real transaction; keep it simple with a client-side fetch.
    src_cur = src.cursor()
    src_cur.execute(f"SELECT * FROM {quote_ident(table)}")
    cols = [d[0] for d in src_cur.description]
    rows = src_cur.fetchall()
    src_cur.close()
    if not rows:
        return 0

    col_list = ", ".join(quote_ident(c) for c in cols)
    placeholders = ", ".join(["%s"] * len(cols))
    insert_sql = f"INSERT INTO {quote_ident(table)} ({col_list}) VALUES ({placeholders})"
    dst_cur = dst.cursor()
    psycopg2.extras.execute_batch(dst_cur, insert_sql, rows, page_size=500)
    dst_cur.close()
    return len(rows)


def recreate_sequences(src, dst) -> None:
    src_cur = src.cursor()
    dst_cur = dst.cursor()
    for seq in fetch_sequences(src_cur):
        src_cur.execute(
            """
            SELECT sequencename, data_type, start_value, min_value, max_value,
                   increment_by, cycle
            FROM pg_sequences
            WHERE schemaname = 'public' AND sequencename = %s
            """,
            (seq,),
        )
        row = src_cur.fetchone()
        if not row:
            continue
        name, data_type, start_value, min_value, max_value, increment_by, cycle = row
        cycle_sql = "CYCLE" if cycle else "NO CYCLE"
        dst_cur.execute(f"DROP SEQUENCE IF EXISTS {quote_ident(name)} CASCADE")
        try:
            dst_cur.execute(
                f"""
                CREATE SEQUENCE {quote_ident(name)}
                    AS {data_type}
                    INCREMENT BY {increment_by}
                    MINVALUE {min_value}
                    MAXVALUE {max_value}
                    START WITH {start_value}
                    {cycle_sql}
                """
            )
        except Exception:
            dst_cur.execute(
                f"""
                CREATE SEQUENCE {quote_ident(name)}
                    INCREMENT BY {increment_by}
                    MINVALUE {min_value}
                    MAXVALUE {max_value}
                    START WITH {start_value}
                    {cycle_sql}
                """
            )
        print(f"  SEQUENCE {name} created")
    src_cur.close()
    dst_cur.close()


def sync_sequence_values(src, dst) -> None:
    """Copy sequence state, then bump each owned sequence to >= MAX(column)."""
    src_cur = src.cursor()
    dst_cur = dst.cursor()
    for seq in fetch_sequences(src_cur):
        src_cur.execute(
            """
            SELECT last_value
            FROM pg_sequences
            WHERE schemaname = 'public' AND sequencename = %s
            """,
            (seq,),
        )
        row = src_cur.fetchone()
        if not row or row[0] is None:
            continue
        last_value = row[0]
        dst_cur.execute("SELECT setval(%s, %s, true)", (seq, last_value))
        print(f"  setval {seq} = {last_value}")

    # After bulk INSERT of explicit IDs, sequences often lag behind MAX(id).
    dst_cur.execute(
        """
        SELECT
            seq.relname AS seq_name,
            tbl.relname AS table_name,
            attr.attname AS column_name
        FROM pg_class seq
        JOIN pg_depend dep ON dep.objid = seq.oid AND dep.deptype = 'a'
        JOIN pg_class tbl ON tbl.oid = dep.refobjid
        JOIN pg_attribute attr
          ON attr.attrelid = tbl.oid AND attr.attnum = dep.refobjsubid
        JOIN pg_namespace n ON n.oid = seq.relnamespace
        WHERE n.nspname = 'public' AND seq.relkind = 'S'
        """
    )
    owned = list(dst_cur.fetchall())
    for seq_name, table_name, column_name in owned:
        dst_cur.execute(
            f"SELECT COALESCE(MAX({quote_ident(column_name)}), 0) "
            f"FROM {quote_ident(table_name)}"
        )
        mx = int(dst_cur.fetchone()[0])
        if mx > 0:
            dst_cur.execute("SELECT setval(%s, %s, true)", (seq_name, mx))
            print(f"  bump {seq_name} to max({table_name}.{column_name})={mx}")

    # Surrogate offering PK sequence created by V17 may not be OWNED BY yet.
    dst_cur.execute(
        "SELECT pg_get_serial_sequence('hoc_ky_hoc_phan', 'id_hoc_ky_hoc_phan')"
    )
    off_seq_row = dst_cur.fetchone()
    if off_seq_row and off_seq_row[0]:
        dst_cur.execute("SELECT COALESCE(MAX(id_hoc_ky_hoc_phan), 0) FROM hoc_ky_hoc_phan")
        mx = int(dst_cur.fetchone()[0])
        if mx > 0:
            dst_cur.execute("SELECT setval(%s, %s, true)", (off_seq_row[0], mx))
            print(f"  bump offering seq {off_seq_row[0]} to {mx}")

    src_cur.close()
    dst_cur.close()


def apply_constraints_and_indexes(src, dst, tables: list[str]) -> None:
    src_cur = src.cursor()
    dst_cur = dst.cursor()

    # Primary keys + unique + checks first (no FK)
    for contype in ("p", "u", "c"):
        for table in tables:
            src_cur.execute(
                """
                SELECT con.conname, pg_get_constraintdef(con.oid)
                FROM pg_constraint con
                JOIN pg_class c ON c.oid = con.conrelid
                JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public'
                  AND c.relname = %s
                  AND con.contype = %s
                ORDER BY con.conname
                """,
                (table, contype),
            )
            for conname, condef in src_cur.fetchall():
                sql = (
                    f"ALTER TABLE {quote_ident(table)} "
                    f"ADD CONSTRAINT {quote_ident(conname)} {condef}"
                )
                try:
                    dst_cur.execute(sql)
                    print(f"  CONSTRAINT {table}.{conname}")
                except Exception as ex:
                    print(f"  ! skip {table}.{conname}: {ex}")

    # Foreign keys
    for table in tables:
        src_cur.execute(
            """
            SELECT con.conname, pg_get_constraintdef(con.oid)
            FROM pg_constraint con
            JOIN pg_class c ON c.oid = con.conrelid
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public'
              AND c.relname = %s
              AND con.contype = 'f'
            ORDER BY con.conname
            """,
            (table,),
        )
        for conname, condef in src_cur.fetchall():
            sql = (
                f"ALTER TABLE {quote_ident(table)} "
                f"ADD CONSTRAINT {quote_ident(conname)} {condef}"
            )
            try:
                dst_cur.execute(sql)
                print(f"  FK {table}.{conname}")
            except Exception as ex:
                print(f"  ! skip FK {table}.{conname}: {ex}")

    # Indexes that are not constraints
    src_cur.execute(
        """
        SELECT indexname, indexdef
        FROM pg_indexes
        WHERE schemaname = 'public'
        ORDER BY indexname
        """
    )
    for indexname, indexdef in src_cur.fetchall():
        # Skip indexes already created as PK/UNIQUE constraints
        src_cur.execute(
            """
            SELECT 1
            FROM pg_constraint con
            JOIN pg_class c ON c.oid = con.conindid
            WHERE c.relname = %s
            LIMIT 1
            """,
            (indexname,),
        )
        if src_cur.fetchone():
            continue
        try:
            dst_cur.execute(indexdef)
            print(f"  INDEX {indexname}")
        except Exception as ex:
            print(f"  ! skip index {indexname}: {ex}")

    # Re-bind serial defaults owned by columns when possible
    src_cur.execute(
        """
        SELECT
            seq.relname AS seq_name,
            tbl.relname AS table_name,
            attr.attname AS column_name
        FROM pg_class seq
        JOIN pg_depend dep ON dep.objid = seq.oid AND dep.deptype = 'a'
        JOIN pg_class tbl ON tbl.oid = dep.refobjid
        JOIN pg_attribute attr ON attr.attrelid = tbl.oid AND attr.attnum = dep.refobjsubid
        JOIN pg_namespace n ON n.oid = seq.relnamespace
        WHERE n.nspname = 'public' AND seq.relkind = 'S'
        """
    )
    for seq_name, table_name, column_name in src_cur.fetchall():
        try:
            dst_cur.execute(
                f"ALTER SEQUENCE {quote_ident(seq_name)} OWNED BY "
                f"{quote_ident(table_name)}.{quote_ident(column_name)}"
            )
        except Exception as ex:
            print(f"  ! skip owned-by {seq_name}: {ex}")

    src_cur.close()
    dst_cur.close()


def reset_public_schema(dst) -> None:
    cur = dst.cursor()
    cur.execute("DROP SCHEMA IF EXISTS public CASCADE")
    cur.execute("CREATE SCHEMA public")
    cur.execute("GRANT ALL ON SCHEMA public TO nhan")
    cur.execute("GRANT ALL ON SCHEMA public TO public")
    cur.close()


def split_sql_statements(sql: str) -> list[str]:
    """Split SQL on semicolons outside dollar-quoted blocks / DO $$ blocks."""
    stmts: list[str] = []
    buf: list[str] = []
    i = 0
    in_dollar = False
    dollar_tag = ""
    while i < len(sql):
        ch = sql[i]
        if not in_dollar and sql.startswith("--", i):
            # skip line comment
            while i < len(sql) and sql[i] != "\n":
                buf.append(sql[i])
                i += 1
            continue
        if not in_dollar and ch == "$":
            # parse dollar tag
            j = i + 1
            while j < len(sql) and (sql[j].isalnum() or sql[j] == "_"):
                j += 1
            if j < len(sql) and sql[j] == "$":
                tag = sql[i : j + 1]
                in_dollar = True
                dollar_tag = tag
                buf.append(tag)
                i = j + 1
                continue
        if in_dollar:
            if sql.startswith(dollar_tag, i):
                buf.append(dollar_tag)
                i += len(dollar_tag)
                in_dollar = False
                dollar_tag = ""
                continue
            buf.append(ch)
            i += 1
            continue
        if ch == ";":
            stmt = "".join(buf).strip()
            if stmt:
                stmts.append(stmt)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    stmt = "".join(buf).strip()
    if stmt:
        stmts.append(stmt)
    return stmts


def run_sql_file(conn, path: pathlib.Path) -> None:
    sql = path.read_text(encoding="utf-8")
    cur = conn.cursor()
    for stmt in split_sql_statements(sql):
        cur.execute(stmt)
    cur.close()
    print(f"  applied {path.name}")


def next_flyway_rank(cur) -> int:
    cur.execute("SELECT COALESCE(MAX(installed_rank), 0) + 1 FROM flyway_schema_history")
    return int(cur.fetchone()[0])


def ensure_flyway_row(cur, version: str, description: str, script: str) -> None:
    cur.execute("SELECT 1 FROM flyway_schema_history WHERE version = %s", (version,))
    if cur.fetchone():
        print(f"  flyway V{version} already recorded")
        return
    rank = next_flyway_rank(cur)
    cur.execute(
        """
        INSERT INTO flyway_schema_history (
            installed_rank, version, description, type, script,
            checksum, installed_by, installed_on, execution_time, success
        ) VALUES (
            %s, %s, %s, 'SQL', %s,
            NULL, %s, NOW(), 0, TRUE
        )
        """,
        (rank, version, description, script, USER),
    )
    print(f"  flyway recorded V{version}")


def main() -> int:
    print(f"=== Sync {SRC_DB} -> {DST_DB} @ {HOST}:{PORT} ===")
    admin = connect("postgres")
    admin_cur = admin.cursor()
    print("Terminating sessions on destination...")
    terminate_backends(admin_cur, DST_DB)
    admin_cur.close()

    src = connect(SRC_DB)
    dst = connect(DST_DB)

    print("Resetting destination schema...")
    reset_public_schema(dst)

    src_cur = src.cursor()
    tables = fetch_tables(src_cur)
    src_cur.close()
    # Copy flyway last among data; create all tables first including flyway
    print("Creating sequences first (for DEFAULT nextval)...")
    recreate_sequences(src, dst)

    print(f"Creating {len(tables)} tables...")
    create_tables(src, dst, tables)

    print("Copying data...")
    for table in tables:
        n = copy_table_data(src, dst, table)
        print(f"  {table}: {n} rows")

    print("Syncing sequence values...")
    sync_sequence_values(src, dst)

    print("Applying constraints / indexes...")
    apply_constraints_and_indexes(src, dst, tables)

    # Verify counts
    print("Verify counts:")
    sc = src.cursor()
    dc = dst.cursor()
    for table in tables:
        sc.execute(f"SELECT COUNT(*) FROM {quote_ident(table)}")
        dc.execute(f"SELECT COUNT(*) FROM {quote_ident(table)}")
        s, d = sc.fetchone()[0], dc.fetchone()[0]
        mark = "OK" if s == d else "MISMATCH"
        print(f"  [{mark}] {table}: src={s} dst={d}")
    sc.close()
    dc.close()

    print("Applying pending migrations after clone...")
    # Bring cloned deploy schema in line with current app migrations.
    # V13 drops leftover subject-catalog tables if deploy still has them.
    for fname in [
        "V13__drop_subject_catalog.sql",
        "V14__add_contract_due_date.sql",
        "V15__backfill_offering_schedule_dates.sql",
        "V16__add_teacher_department.sql",
        "V17__offering_surrogate_primary_key.sql",
    ]:
        run_sql_file(dst, MIGRATION_DIR / fname)

    print("Re-bump sequences after migrations...")
    sync_sequence_values(src, dst)

    cur = dst.cursor()
    ensure_flyway_row(cur, "10", "add subject catalog versions", "V10__add_subject_catalog_versions.sql")
    ensure_flyway_row(cur, "11", "move grade weights to hoc ky hoc phan", "V11__move_grade_weights_to_hoc_ky_hoc_phan.sql")
    ensure_flyway_row(cur, "12", "add teacher table", "V12__add_teacher_table.sql")
    ensure_flyway_row(cur, "13", "drop subject catalog", "V13__drop_subject_catalog.sql")
    ensure_flyway_row(cur, "14", "add contract due date", "V14__add_contract_due_date.sql")
    ensure_flyway_row(cur, "15", "backfill offering schedule dates", "V15__backfill_offering_schedule_dates.sql")
    ensure_flyway_row(cur, "16", "add teacher department", "V16__add_teacher_department.sql")
    ensure_flyway_row(cur, "17", "offering surrogate primary key", "V17__offering_surrogate_primary_key.sql")

    # Final checks
    cur.execute(
        """
        SELECT a.attname
        FROM pg_index i
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
        WHERE i.indrelid = 'hoc_ky_hoc_phan'::regclass AND i.indisprimary
        ORDER BY a.attnum
        """
    )
    print("hoc_ky_hoc_phan PK:", [r[0] for r in cur.fetchall()])
    cur.execute("SELECT COUNT(*) FROM hoc_ky_hoc_phan")
    print("offerings:", cur.fetchone()[0])
    cur.execute("SELECT COUNT(*) FROM diem_so WHERE id_hoc_ky_hoc_phan IS NOT NULL")
    print("grades linked to offering:", cur.fetchone()[0])
    cur.execute("SELECT COUNT(*) FROM diem_so WHERE id_hoc_ky_hoc_phan IS NULL")
    print("grades missing offering link:", cur.fetchone()[0])
    cur.execute(
        "SELECT version, description, success FROM flyway_schema_history ORDER BY installed_rank"
    )
    print("Flyway:")
    for r in cur.fetchall():
        print(f"  V{r[0]} | {r[1]} | ok={r[2]}")
    cur.close()

    src.close()
    dst.close()
    admin.close()
    print("=== DONE ===")
    return 0


if __name__ == "__main__":
    sys.exit(main())
