-- CreateEnum
CREATE TYPE "Role" AS ENUM ('mahasiswa', 'admin');

-- CreateEnum
CREATE TYPE "Status" AS ENUM ('pending', 'confirmed', 'returned', 'expired', 'cancelled');

-- CreateTable
CREATE TABLE "users" (
    "user_id" SERIAL NOT NULL,
    "nim_nip" VARCHAR(20) NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(100) NOT NULL,
    "phone_number" VARCHAR(20),
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "categories" (
    "category_id" SERIAL NOT NULL,
    "category_name" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id")
);

-- CreateTable
CREATE TABLE "books" (
    "book_id" SERIAL NOT NULL,
    "category_id" INTEGER NOT NULL,
    "isbn" VARCHAR(20) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "author" VARCHAR(150) NOT NULL,
    "publisher" VARCHAR(100) NOT NULL,
    "publication_year" INTEGER NOT NULL,
    "shelf_location" VARCHAR(50) NOT NULL,
    "description" TEXT NOT NULL,
    "cover_url" TEXT,
    "total_copies" INTEGER NOT NULL,
    "available_copies" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "books_pkey" PRIMARY KEY ("book_id")
);

-- CreateTable
CREATE TABLE "reservations" (
    "reservation_id" SERIAL NOT NULL,
    "booking_code" VARCHAR(20) NOT NULL,
    "user_id" INTEGER NOT NULL,
    "book_id" INTEGER NOT NULL,
    "confirmed_by" INTEGER,
    "reserved_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pickup_at" TIMESTAMPTZ NOT NULL,
    "pickup_deadline" TIMESTAMPTZ NOT NULL,
    "confirmed_at" TIMESTAMPTZ,
    "returned_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "status" "Status" NOT NULL DEFAULT 'pending',
    "notes" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "reservations_pkey" PRIMARY KEY ("reservation_id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "user_id" INTEGER NOT NULL,
    "book_id" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("book_id","user_id")
);

-- CreateTable
CREATE TABLE "settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "open" INTEGER NOT NULL DEFAULT 8,
    "close" INTEGER NOT NULL DEFAULT 16,
    "grace" INTEGER NOT NULL DEFAULT 120,
    "quota" INTEGER NOT NULL DEFAULT 3,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_nim_nip_key" ON "users"("nim_nip");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "categories_category_name_key" ON "categories"("category_name");

-- CreateIndex
CREATE UNIQUE INDEX "books_isbn_key" ON "books"("isbn");

-- CreateIndex
CREATE INDEX "books_category_id_available_copies_idx" ON "books"("category_id", "available_copies");

-- CreateIndex
CREATE UNIQUE INDEX "reservations_booking_code_key" ON "reservations"("booking_code");

-- CreateIndex
CREATE INDEX "reservations_user_id_status_idx" ON "reservations"("user_id", "status");

-- CreateIndex
CREATE INDEX "reservations_book_id_status_idx" ON "reservations"("book_id", "status");

-- CreateIndex
CREATE INDEX "reservations_status_pickup_deadline_idx" ON "reservations"("status", "pickup_deadline");

-- AddForeignKey
ALTER TABLE "books" ADD CONSTRAINT "books_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("category_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("book_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_confirmed_by_fkey" FOREIGN KEY ("confirmed_by") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("book_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE books ADD CONSTRAINT stock_range CHECK (total_copies >= 0 AND available_copies BETWEEN 0 AND total_copies);
ALTER TABLE reviews ADD CONSTRAINT stars CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE settings ADD CONSTRAINT valid_policy CHECK (id=1 AND open>=0 AND close<=23 AND open<close AND grace BETWEEN 1 AND 720 AND quota BETWEEN 1 AND 20);
ALTER TABLE reservations ADD CONSTRAINT valid_times CHECK (
 pickup_deadline > pickup_at AND
 (status IN ('confirmed','returned')) = (confirmed_at IS NOT NULL) AND
 (confirmed_at IS NULL) = (confirmed_by IS NULL) AND
 (status='returned') = (returned_at IS NOT NULL) AND
 (returned_at IS NULL OR returned_at >= confirmed_at)
);
CREATE SEQUENCE booking_serial MAXVALUE 999999999 NO CYCLE;
INSERT INTO settings (id) VALUES (1);
