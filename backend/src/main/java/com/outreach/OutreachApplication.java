package com.outreach;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@MapperScan("com.outreach.mapper")
@EnableScheduling
public class OutreachApplication {
    public static void main(String[] args) {
        SpringApplication.run(OutreachApplication.class, args);
    }
}
