CREATE DATABASE IF NOT EXISTS `campus_trace`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `campus_trace`;

CREATE TABLE IF NOT EXISTS `users` (
  `user_id` INT NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` VARCHAR(50) NOT NULL DEFAULT 'user',
  `account_status` VARCHAR(50) NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `lost_items` (
  `lost_item_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `item_name` VARCHAR(255) NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `brand` VARCHAR(100) DEFAULT NULL,
  `colour` VARCHAR(100) DEFAULT NULL,
  `description` TEXT NOT NULL,
  `lost_date` DATE NOT NULL,
  `lost_time` TIME DEFAULT NULL,
  `location` VARCHAR(255) NOT NULL,
  `status` VARCHAR(50) NOT NULL DEFAULT 'open',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`lost_item_id`),
  KEY `idx_lost_items_user_id` (`user_id`),
  KEY `idx_lost_items_created_at` (`created_at`),
  CONSTRAINT `fk_lost_items_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `found_items` (
  `found_item_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `item_name` VARCHAR(255) NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `brand` VARCHAR(100) DEFAULT NULL,
  `colour` VARCHAR(100) DEFAULT NULL,
  `description` TEXT NOT NULL,
  `found_date` DATE NOT NULL,
  `found_time` TIME DEFAULT NULL,
  `location` VARCHAR(255) NOT NULL,
  `status` VARCHAR(50) NOT NULL DEFAULT 'open',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`found_item_id`),
  KEY `idx_found_items_user_id` (`user_id`),
  KEY `idx_found_items_created_at` (`created_at`),
  CONSTRAINT `fk_found_items_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `private_item_details` (
  `detail_id` INT NOT NULL AUTO_INCREMENT,
  `lost_item_id` INT DEFAULT NULL,
  `found_item_id` INT DEFAULT NULL,
  `distinguishing_features` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`detail_id`),
  KEY `idx_private_lost_item` (`lost_item_id`),
  KEY `idx_private_found_item` (`found_item_id`),
  CONSTRAINT `fk_private_lost_item`
    FOREIGN KEY (`lost_item_id`) REFERENCES `lost_items` (`lost_item_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_private_found_item`
    FOREIGN KEY (`found_item_id`) REFERENCES `found_items` (`found_item_id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
