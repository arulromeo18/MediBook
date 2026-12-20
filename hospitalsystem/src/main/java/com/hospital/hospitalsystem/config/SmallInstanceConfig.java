package com.hospital.hospitalsystem.config;

import org.springframework.boot.autoconfigure.mongo.MongoClientSettingsBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import java.util.concurrent.TimeUnit;

@Configuration(proxyBeanMethods = false)
public class SmallInstanceConfig {
    @Bean
    MongoClientSettingsBuilderCustomizer connectionLimits() {
        return builder -> builder.applyToConnectionPoolSettings(pool -> pool
                        .maxSize(8).minSize(0).maxWaitTime(5, TimeUnit.SECONDS)
                        .maxConnectionIdleTime(90, TimeUnit.SECONDS))
                .applyToClusterSettings(cluster -> cluster.serverSelectionTimeout(10, TimeUnit.SECONDS))
                .applyToSocketSettings(socket -> socket.connectTimeout(6, TimeUnit.SECONDS)
                        .readTimeout(12, TimeUnit.SECONDS));
    }
}
