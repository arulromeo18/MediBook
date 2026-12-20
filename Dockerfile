FROM node:22-bookworm-slim AS ui
WORKDIR /src/hospital-frontend
COPY hospital-frontend/package*.json ./
RUN npm ci --no-audit --no-fund --ignore-scripts
COPY hospital-frontend/public/ ./public/
COPY hospital-frontend/src/ ./src/
RUN CI=true GENERATE_SOURCEMAP=false REACT_APP_API_URL="" npm run build && test -s build/index.html

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src/hospitalsystem
COPY hospitalsystem/pom.xml ./
COPY hospitalsystem/src/ ./src/
COPY --from=ui /src/hospital-frontend/build/ /src/hospital-frontend/build/
RUN mvn -B -ntp -Pbundled-ui clean package

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
COPY --from=build /src/hospitalsystem/target/hospitalsystem-0.0.1-SNAPSHOT.jar app.jar
COPY hospitalsystem/runtime.args runtime.args
USER 10001:10001
ENV PORT=10000
EXPOSE 10000
ENTRYPOINT ["java", "@runtime.args", "-jar", "app.jar"]
