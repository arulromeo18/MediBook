package com.hospital.hospitalsystem.repository;

import com.hospital.hospitalsystem.model.Appointment;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import org.springframework.data.mongodb.repository.Aggregation;

public interface AppointmentRepository extends MongoRepository<Appointment, String> {

    record StatusCount(String status, long amount) {}

    @Aggregation(pipeline = {
        "{ '$group': { '_id': '$status', 'amount': { '$sum': 1 } } }",
        "{ '$project': { '_id': 0, 'status': '$_id', 'amount': 1 } }"
    })
    List<StatusCount> countByStatus();

    boolean existsByHospitalId(String hospitalId);
    boolean existsByDoctorId(String doctorId);

    List<Appointment> findByPatientId(String patientId);

    List<Appointment> findByDoctorId(String doctorId);

    List<Appointment> findByDoctorIdAndAppointmentDate(String doctorId, String appointmentDate);

    List<Appointment> findByAppointmentDate(String appointmentDate);

    List<Appointment> findByPatientEmail(String email);
}
