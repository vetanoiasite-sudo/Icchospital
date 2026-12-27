-- ICC (International Cardiac Center) – MySQL schema
-- Independent replacement for the WordPress database (the original WP database is untouched).
-- Usage:  mysql -u <user> -p < database/schema.sql      (creates database `icc_app`)

CREATE DATABASE IF NOT EXISTS `icc_app` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `icc_app`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS admin_tokens, admins, subscribers, contact_messages, appointments,
  partners, testimonials, doctor_specialty, doctors, specialties, page_sections, pages,
  menu_items, menus, settings;
SET FOREIGN_KEY_CHECKS = 1;

-- Key/value site settings (contact info, hours, logo, footer text ...)
CREATE TABLE settings (
  `key`        VARCHAR(100) NOT NULL PRIMARY KEY,
  `value`      JSON NOT NULL,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Navigation menus (primary, footer, legal)
CREATE TABLE menus (
  id    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug  VARCHAR(100) NOT NULL UNIQUE,
  name  VARCHAR(150) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE menu_items (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  menu_id   INT UNSIGNED NOT NULL,
  parent_id INT UNSIGNED NULL,
  label     VARCHAR(190) NOT NULL,
  url       VARCHAR(500) NOT NULL,
  position  INT NOT NULL DEFAULT 0,
  FOREIGN KEY (menu_id)   REFERENCES menus(id)      ON DELETE CASCADE,
  FOREIGN KEY (parent_id) REFERENCES menu_items(id) ON DELETE CASCADE,
  INDEX (menu_id, position)
) ENGINE=InnoDB;

-- Pages (replaces WP "page" post type). `blocks` holds parsed rich content for text pages.
CREATE TABLE pages (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wp_id           INT UNSIGNED NULL,
  page_key        VARCHAR(100) NOT NULL UNIQUE,
  slug            VARCHAR(255) NOT NULL UNIQUE,         -- original WP slug => same URL
  template        VARCHAR(50)  NOT NULL,                -- home|about|doctors|departments|contact|schedule|content|landing
  language        CHAR(2) NOT NULL DEFAULT 'ar',
  title           VARCHAR(255) NOT NULL,
  seo_title       VARCHAR(255) NULL,
  seo_description VARCHAR(500) NULL,
  blocks          JSON NULL,
  status          ENUM('publish','draft') NOT NULL DEFAULT 'publish',
  published_at    DATETIME NULL,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Structured, editable content sections of a page (Elementor sections -> rows)
CREATE TABLE page_sections (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  page_id     INT UNSIGNED NOT NULL,
  section_key VARCHAR(100) NOT NULL,
  position    INT NOT NULL DEFAULT 0,
  data        JSON NOT NULL,
  FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE,
  UNIQUE KEY uq_page_section (page_id, section_key),
  INDEX (page_id, position)
) ENGINE=InnoDB;

-- "Speciality" taxonomy (children of the WP category "Speciality")
CREATE TABLE specialties (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wp_id     INT UNSIGNED NULL,
  slug      VARCHAR(190) NOT NULL UNIQUE,
  name      VARCHAR(190) NOT NULL,
  position  INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- Doctors (WP posts in category "Doctor" + their custom fields)
CREATE TABLE doctors (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wp_id             INT UNSIGNED NULL,
  slug              VARCHAR(255) NOT NULL UNIQUE,
  name              VARCHAR(255) NOT NULL,
  specialty_summary VARCHAR(255) NULL,
  image             VARCHAR(500) NULL,       -- card photo (lists, home)
  profile_image     VARCHAR(500) NULL,       -- photo used in the doctor's own page hero (falls back to image)
  avatar_image      VARCHAR(500) NULL,       -- small round photo (doctor page hero on mobile; falls back to image)
  bio               TEXT NULL,
  stats             JSON NULL,       -- [{value,prefix,suffix,label}]
  sections          JSON NULL,       -- [{title,items[]}]
  seo_description   VARCHAR(500) NULL,
  featured          TINYINT(1) NOT NULL DEFAULT 0,   -- shown in the home page team section
  book_enabled      TINYINT(1) NOT NULL DEFAULT 1,   -- show the "book a consultation" button for this doctor
  featured_order    INT NOT NULL DEFAULT 0,          -- order inside the home page team section (1 = first)
  status            ENUM('publish','draft') NOT NULL DEFAULT 'publish',
  position          INT NOT NULL DEFAULT 0,
  published_at      DATETIME NULL,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FULLTEXT KEY ft_doctor_name (name),
  INDEX (status, position)
) ENGINE=InnoDB;

CREATE TABLE doctor_specialty (
  doctor_id    INT UNSIGNED NOT NULL,
  specialty_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (doctor_id, specialty_id),
  FOREIGN KEY (doctor_id)    REFERENCES doctors(id)     ON DELETE CASCADE,
  FOREIGN KEY (specialty_id) REFERENCES specialties(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE testimonials (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  wp_id       INT UNSIGNED NULL,
  author      VARCHAR(190) NOT NULL DEFAULT 'مريض',
  content     TEXT NOT NULL,
  rating      TINYINT UNSIGNED NOT NULL DEFAULT 5,
  status      ENUM('publish','draft') NOT NULL DEFAULT 'publish',
  published_at DATETIME NULL
) ENGINE=InnoDB;

CREATE TABLE partners (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(190) NOT NULL,
  logo      VARCHAR(500) NOT NULL,
  position  INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- Booking requests (Elementor popup + doctor-page forms)
CREATE TABLE appointments (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  doctor_id    INT UNSIGNED NULL,
  specialty_id INT UNSIGNED NULL,
  full_name    VARCHAR(190) NOT NULL,
  phone        VARCHAR(40)  NOT NULL,
  age          TINYINT UNSIGNED NULL,
  visit_date   DATE NOT NULL,
  visit_time   VARCHAR(5) NULL,
  visit_type   VARCHAR(60) NULL,
  message      TEXT NULL,
  status       ENUM('new','confirmed','cancelled','done') NOT NULL DEFAULT 'new',
  ip           VARCHAR(45) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (doctor_id)    REFERENCES doctors(id)     ON DELETE SET NULL,
  FOREIGN KEY (specialty_id) REFERENCES specialties(id) ON DELETE SET NULL,
  INDEX (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE contact_messages (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name  VARCHAR(190) NOT NULL,
  phone      VARCHAR(40) NULL,
  email      VARCHAR(190) NULL,
  subject    VARCHAR(255) NULL,
  message    TEXT NOT NULL,
  is_read    TINYINT(1) NOT NULL DEFAULT 0,
  ip         VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE subscribers (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(190) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE admins (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE admin_tokens (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  admin_id   INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
) ENGINE=InnoDB;
