package com.hospital.hospitalsystem.security;

import com.hospital.hospitalsystem.model.Doctor;
import com.hospital.hospitalsystem.model.Patient;
import com.hospital.hospitalsystem.repository.DoctorRepository;
import com.hospital.hospitalsystem.repository.PatientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {

        // First check patients collection (patients + admin)
        Optional<Patient> patientOpt = patientRepository.findByEmail(email);
        if (patientOpt.isPresent()) {
            Patient patient = patientOpt.get();
            return new User(
                    patient.getEmail(),
                    patient.getPassword(),
                    List.of(new SimpleGrantedAuthority(patient.getRole()))
            );
        }

        // Then check doctors collection
        Optional<Doctor> doctorOpt = doctorRepository.findByEmail(email);
        if (doctorOpt.isPresent()) {
            Doctor doctor = doctorOpt.get();
            return new User(
                    doctor.getEmail(),
                    doctor.getPassword(),
                    List.of(new SimpleGrantedAuthority(doctor.getRole()))
            );
        }

        throw new UsernameNotFoundException("User not found: " + email);
    }
}