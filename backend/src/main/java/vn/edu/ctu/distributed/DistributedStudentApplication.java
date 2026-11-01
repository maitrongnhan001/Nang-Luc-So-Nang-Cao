package vn.edu.ctu.distributed;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class DistributedStudentApplication {

    public static void main(String[] args) {
        SpringApplication.run(DistributedStudentApplication.class, args);
    }
}
