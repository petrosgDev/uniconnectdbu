-- UniConnect DBU — MySQL 8+ Database Schema

CREATE DATABASE IF NOT EXISTS uniconnect_dbu
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE uniconnect_dbu;

CREATE TABLE IF NOT EXISTS campus_events (
    id VARCHAR(255) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(255) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    long_description VARCHAR(4000),
    date VARCHAR(255) NOT NULL,
    time VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    venue_zone VARCHAR(255) NOT NULL,
    campus VARCHAR(255) DEFAULT 'Main Campus',
    organizer VARCHAR(255) NOT NULL,
    organizer_email VARCHAR(255),
    organizer_department VARCHAR(255),
    capacity INT NOT NULL DEFAULT 0,
    registered_count INT NOT NULL DEFAULT 0,
    attended_count INT NOT NULL DEFAULT 0,
    price_etb INT NOT NULL DEFAULT 0,
    image VARCHAR(255),
    status VARCHAR(255) NOT NULL DEFAULT 'approved',
    created_at VARCHAR(255),
    is_sample_data BOOLEAN NOT NULL DEFAULT FALSE,
    target_audience VARCHAR(255) DEFAULT 'All DBU Students',
    required_resources VARCHAR(255),
    registration_deadline VARCHAR(255),
    certificate_available BOOLEAN NOT NULL DEFAULT TRUE,
    review_note VARCHAR(255),
    vendor_subtype VARCHAR(255) DEFAULT 'club',
    approval_method VARCHAR(255) DEFAULT 'upload_document',
    evidence_file_name VARCHAR(255),
    evidence_file_url VARCHAR(1000),
    approval_message VARCHAR(1000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_highlights (
    event_id VARCHAR(255) NOT NULL,
    highlight VARCHAR(255),
    CONSTRAINT fk_event_highlights_event
        FOREIGN KEY (event_id) REFERENCES campus_events (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tickets (
    id VARCHAR(255) PRIMARY KEY,
    event_id VARCHAR(255) NOT NULL,
    event_title VARCHAR(255),
    event_category VARCHAR(255),
    event_date VARCHAR(255),
    event_time VARCHAR(255),
    venue VARCHAR(255),
    student_id VARCHAR(255),
    student_name VARCHAR(255),
    student_email VARCHAR(255) NOT NULL,
    student_department VARCHAR(255),
    issued_at VARCHAR(255),
    checked_in_at VARCHAR(255),
    status VARCHAR(255) NOT NULL DEFAULT 'valid',
    INDEX idx_tickets_event_email (event_id, student_email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS certificates (
    id VARCHAR(255) PRIMARY KEY,
    certificate_code VARCHAR(255) NOT NULL UNIQUE,
    title VARCHAR(255),
    event_id VARCHAR(255),
    event_name VARCHAR(255),
    event_description VARCHAR(1500),
    event_date VARCHAR(255),
    completion_date VARCHAR(255),
    recipient_name VARCHAR(255),
    recipient_email VARCHAR(255),
    recipient_university_id VARCHAR(255),
    recipient_department VARCHAR(255),
    ticket_id VARCHAR(255),
    organizer_name VARCHAR(255),
    signatory_name VARCHAR(255),
    signatory_title VARCHAR(255),
    template_id VARCHAR(255) DEFAULT 'classic-crest',
    logo_url LONGTEXT,
    signature_url LONGTEXT,
    included_fields VARCHAR(500) DEFAULT 'fullName,universityId,department',
    issue_date VARCHAR(255),
    issuer VARCHAR(255),
    verification_status VARCHAR(255) DEFAULT 'verified',
    hours_completed INT NOT NULL DEFAULT 0,
    INDEX idx_certificates_event_recipient (event_id, recipient_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS governance_logs (
    id VARCHAR(255) PRIMARY KEY,
    action VARCHAR(500) NOT NULL,
    actor VARCHAR(255),
    timestamp VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS organizer_applications (
    id VARCHAR(255) PRIMARY KEY,
    applicant_name VARCHAR(255),
    applicant_email VARCHAR(255),
    organization_name VARCHAR(255),
    college VARCHAR(255),
    submitted_at VARCHAR(255),
    status VARCHAR(255) NOT NULL DEFAULT 'pending'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_accounts (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    role VARCHAR(255) NOT NULL DEFAULT 'student',
    account_group VARCHAR(255) DEFAULT 'user',
    department VARCHAR(255) DEFAULT 'Computer Science',
    student_id_number VARCHAR(255),
    username VARCHAR(30),
    bio VARCHAR(280),
    phone VARCHAR(40),
    gender VARCHAR(40),
    college VARCHAR(200),
    campus VARCHAR(120),
    year_level VARCHAR(80),
    avatar_url LONGTEXT,
    organization_name VARCHAR(160),
    organization_description VARCHAR(500),
    organization_category VARCHAR(100),
    organization_logo_url LONGTEXT,
    contact_phone VARCHAR(40),
    contact_email VARCHAR(254),
    vendor_subtype VARCHAR(40),
    verification_status VARCHAR(40),
    onboarding_step INT NOT NULL DEFAULT 0,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    profile_completion INT NOT NULL DEFAULT 0,
    auth_provider VARCHAR(255) DEFAULT 'clerk',
    password_hash VARCHAR(255),
    created_at VARCHAR(255),
    last_login_at VARCHAR(255),
    INDEX idx_user_accounts_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_interests (
    user_id VARCHAR(255) NOT NULL,
    interest VARCHAR(100),
    CONSTRAINT fk_user_interests_user FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_event_preferences (
    user_id VARCHAR(255) NOT NULL,
    preference VARCHAR(100),
    CONSTRAINT fk_user_event_preferences_user FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_followed_organizations (
    user_id VARCHAR(255) NOT NULL,
    organization_id VARCHAR(160),
    CONSTRAINT fk_user_followed_organizations_user FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_post_preferences (
    user_id VARCHAR(255) NOT NULL,
    preference VARCHAR(100),
    CONSTRAINT fk_user_post_preferences_user FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_notification_preferences (
    user_id VARCHAR(255) NOT NULL,
    preference VARCHAR(100),
    CONSTRAINT fk_user_notification_preferences_user FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_vendor_services (
    user_id VARCHAR(255) NOT NULL,
    service VARCHAR(100),
    CONSTRAINT fk_user_vendor_services_user FOREIGN KEY (user_id) REFERENCES user_accounts (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_assets (
    id VARCHAR(255) PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL UNIQUE,
    content_type VARCHAR(255) NOT NULL,
    external_url VARCHAR(1000),
    data LONGBLOB
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platform_catalogs (
    catalog_key VARCHAR(255) PRIMARY KEY,
    category VARCHAR(255) NOT NULL DEFAULT 'catalog',
    payload_json LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
