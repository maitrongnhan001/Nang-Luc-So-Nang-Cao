-- 1. Create the user with a password and login privileges
CREATE USER cuong WITH PASSWORD 'StrongPassword123!' LOGIN;

-- 2. Grant full superuser privileges (unrestricted admin access)
ALTER USER cuong WITH SUPERUSER CREATEDB CREATEROLE REPLICATION;


-------------------------------------------------------------
-- 1. Create the user with a password and login privileges
CREATE USER thoai WITH PASSWORD 'StrongPassword123!' LOGIN;

-- 2. Grant full superuser privileges (unrestricted admin access)
ALTER USER thoai WITH SUPERUSER CREATEDB CREATEROLE REPLICATION;


-------------------------------------------------------------
-- 1. Create the user with a password and login privileges
CREATE USER tham WITH PASSWORD 'StrongPassword123!' LOGIN;

-- 2. Grant full superuser privileges (unrestricted admin access)
ALTER USER tham WITH SUPERUSER CREATEDB CREATEROLE REPLICATION;

-------------------------------------------------------------
-- 1. Create the user with a password and login privileges
CREATE USER nhan WITH PASSWORD 'StrongPassword123!' LOGIN;

-- 2. Grant full superuser privileges (unrestricted admin access)
ALTER USER nhan WITH SUPERUSER CREATEDB CREATEROLE REPLICATION;
