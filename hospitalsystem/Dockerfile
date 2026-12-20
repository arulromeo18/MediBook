# Optional backend-only image. Use the repository root Dockerfile for the full Render site.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml ./
COPY src ./src
RUN mvn -B -ntp clean package

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
COPY --from=build /app/target/hospitalsystem-0.0.1-SNAPSHOT.jar app.jar
COPY runtime.args runtime.args
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "@runtime.args", "-jar", "app.jar"]
