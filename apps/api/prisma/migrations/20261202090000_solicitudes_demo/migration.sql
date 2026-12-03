-- Solicitudes de demo de la web comercial.
CREATE TABLE "demo_requests" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "license" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "comments" TEXT,
    "source" TEXT,
    "ip" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "demo_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "demo_requests_country_check" CHECK ("country" IN ('CO', 'MX', 'PE', 'OTHER')),
    CONSTRAINT "demo_requests_license_check" CHECK ("license" IN ('licensed', 'in_progress', 'none')),
    CONSTRAINT "demo_requests_status_check" CHECK ("status" IN ('new', 'contacted', 'closed'))
);
CREATE INDEX "demo_requests_createdAt_idx" ON "demo_requests"("createdAt");
