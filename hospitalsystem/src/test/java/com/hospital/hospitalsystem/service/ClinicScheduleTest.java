package com.hospital.hospitalsystem.service;

import com.hospital.hospitalsystem.model.Doctor;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.TextStyle;
import java.util.List;
import java.util.Locale;
import static org.junit.jupiter.api.Assertions.*;

class ClinicScheduleTest {
    private final ClinicSchedule schedule = new ClinicSchedule("UTC");
    private final Doctor doctor = new Doctor();
    private final LocalDate today = LocalDate.now(ZoneOffset.UTC);
    private final LocalDate next = today.plusDays(2);

    @Test
    void rejectsPastAndInvalidDates() {
        assertFalse(schedule.isOpen(doctor, today.minusDays(1).toString(), "23:59"));
        assertFalse(schedule.isOpen(doctor, "2040-02-31", "10:30"));
        assertFalse(schedule.isOpen(doctor, next.toString(), "24:00"));
        assertFalse(schedule.isOpen(doctor, next.toString(), "10:00:00"));
        assertFalse(schedule.isOpen(doctor, next.toString(), null));
    }

    @Test
    void acceptsShortAndFullDayNamesButRejectsDaysOff() {
        for (var style : List.of(TextStyle.FULL, TextStyle.SHORT)) {
            doctor.setAvailableDays(List.of(next.getDayOfWeek().getDisplayName(style, Locale.ENGLISH)));
            assertTrue(schedule.isOpen(doctor, next.toString(), "09:30"));
            assertFalse(schedule.isOpen(doctor, next.plusDays(1).toString(), "09:30"));
        }
    }
}
