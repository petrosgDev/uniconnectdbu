# Multi-stage Docker build for UniConnect DBU Clean Architecture Spring Boot API
FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY domain/pom.xml ./domain/pom.xml
COPY infrastructure/pom.xml ./infrastructure/pom.xml
COPY application/pom.xml ./application/pom.xml
RUN mvn -B dependency:go-offline

COPY domain/src ./domain/src
COPY infrastructure/src ./infrastructure/src
COPY application/src ./application/src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /workspace/application/target/uniconnect-application-1.0.0.jar app.jar

EXPOSE 8080
ENV PORT=8080
ENTRYPOINT ["java", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
