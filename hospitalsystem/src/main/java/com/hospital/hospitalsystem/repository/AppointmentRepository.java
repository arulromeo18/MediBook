package com.hospital.hospitalsystem.repository;

import com.hospital.hospitalsystem.model.Appointment;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface AppointmentRepository extends MongoRepository<Appointment, String> {

    boolean existsByHospitalId(String hospitalId);
    boolean existsByDoctorId(String doctorId);

    List<Appointment> findByPatientId(String patientId);

    List<Appointment> findByDoctorId(String doctorId);

    List<Appointment> findByDoctorIdAndAppointmentDate(String doctorId, String appointmentDate);

    List<Appointment> findByAppointmentDate(String appointmentDate);

    List<Appointment> findByPatientEmail(String email);
}
