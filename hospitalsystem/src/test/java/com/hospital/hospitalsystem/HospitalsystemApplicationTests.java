package com.hospital.hospitalsystem;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
    "jwt.secret=local-test-fixture-only-never-use-in-production",
    "spring.mail.username=test@example.invalid", "spring.mail.password=unused",
    "spring.data.mongodb.uri=mongodb://127.0.0.1:1/test", "app.ensure-indexes=false"
})
class HospitalsystemApplicationTests {

    @Test
    void contextLoads() {
    }
}
