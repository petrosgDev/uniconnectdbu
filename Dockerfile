# Multi-stage Docker build for UniConnect DBU Clean Architecture Java + React application
FROM node:20-alpine AS frontend-build
WORKDIR /frontend
COPY presentation/src/main/frontend/package.json ./
RUN npm install
COPY presentation/src/main/frontend/ ./
RUN mkdir -p /resources/static && npm run build

FROM maven:3.9.9-eclipse-temurin-17 AS backend-build
WORKDIR /workspace

COPY pom.xml ./pom.xml
COPY domain/pom.xml ./domain/pom.xml
COPY presentation/pom.xml ./presentation/pom.xml
COPY application/pom.xml ./application/pom.xml
COPY infrastructure/pom.xml ./infrastructure/pom.xml
RUN mvn -B dependency:go-offline

COPY domain/src ./domain/src
COPY presentation/src/main/java ./presentation/src/main/java
COPY application/src ./application/src
COPY infrastructure/src ./infrastructure/src
COPY --from=frontend-build /resources/static ./presentation/src/main/resources/static
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=backend-build /workspace/infrastructure/target/uniconnect-infrastructure-1.0.0.jar app.jar

EXPOSE 8080
ENV PORT=8080
ENTRYPOINT ["java", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
