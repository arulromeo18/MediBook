package com.hospital.hospitalsystem.config;

import java.util.List;
import java.util.Set;
import org.bson.Document;
import com.mongodb.client.model.IndexOptions;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name="app.ensure-indexes", matchIfMissing=true)
public class BookingIndexes {
    public BookingIndexes(MongoTemplate mongo,
            @Value("${MEDIBOOK_MIGRATE_SLOT_INDEX:false}") boolean migrate) {
        var bookings = mongo.getCollection("appointments");
        // A different key order lets us install the replacement before retiring an old index.
        var keys = new Document("appointmentDate", 1).append("doctorId", 1).append("appointmentTime", 1);
        var active = new Document("status", new Document("$in", List.of("PENDING","CONFIRMED","COMPLETED")));
        bookings.createIndex(keys, new IndexOptions().name("active_slot_v2").unique(true)
                .partialFilterExpression(active));
        for (Document index : bookings.listIndexes()) {
            if (!Boolean.TRUE.equals(index.getBoolean("unique")) || index.containsKey("partialFilterExpression"))
                continue;
            if (!index.get("key", Document.class).keySet().equals(keys.keySet())) continue;
            String name = index.getString("name");
            if (!migrate || !Set.of("doctor_date_time_unique", "doctorId_1_appointmentDate_1_appointmentTime_1").contains(name))
                throw new IllegalStateException("Legacy appointment index " + name + ". See README for migration.");
            bookings.dropIndex(name);
        }
        bookings.createIndex(new Document("appointmentDate",1).append("tokenNumber",1),
                new IndexOptions().name("date_token"));
        mongo.getCollection("doctors").createIndex(new Document("email",1),
                new IndexOptions().unique(true).sparse(true));
        mongo.getCollection("patients").createIndex(new Document("email",1), new IndexOptions().unique(true));
    }
}
