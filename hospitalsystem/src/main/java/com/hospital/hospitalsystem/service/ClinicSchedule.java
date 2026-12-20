package com.hospital.hospitalsystem.service;

import com.hospital.hospitalsystem.model.Doctor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import java.time.*;
import java.time.format.TextStyle;
import java.util.Locale;

@Component
public class ClinicSchedule {
    private final ZoneId zone;
    public ClinicSchedule(@Value("${app.clinic-zone}") String zone) {
        this.zone = ZoneId.of(zone);
    }

    public boolean isOpen(Doctor doctor, String date, String time) {
        if (date == null || time == null || !date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")
                || !time.matches("[0-9]{2}:[0-9]{2}")) return false;
        try {
            LocalDateTime slot = LocalDateTime.of(LocalDate.parse(date), LocalTime.parse(time));
            if (!slot.isAfter(LocalDateTime.now(zone))) return false;
            DayOfWeek day = slot.getDayOfWeek();
            return doctor.getAvailableDays() == null || doctor.getAvailableDays().isEmpty()
                    || doctor.getAvailableDays().stream().anyMatch(d ->
                    day.getDisplayName(TextStyle.SHORT, Locale.ENGLISH).equalsIgnoreCase(d)
                    || day.getDisplayName(TextStyle.FULL, Locale.ENGLISH).equalsIgnoreCase(d));
        } catch (DateTimeException invalid) {
            return false;
        }
    }
}
