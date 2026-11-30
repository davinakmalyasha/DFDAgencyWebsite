import { z } from 'zod';

// Decoupled Zod Schemas for Next.js UI Validation
// Mirrors the backend architecture to ensure 100% data integrity without Turbopack symlink breakage.

export const loginSchema = z.object({
    identity: z.string().min(1, 'Email or username is required'),
    password: z.string().min(8, 'Password must be at least 8 characters')
});

export const registerSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Enter a valid email'),
    password: z.string()
        .min(8, 'Password must be at least 8 characters')
        .regex(/[A-Za-z]/, 'Include at least one letter')
        .regex(/\d/, 'Include at least one number'),
    confirmPassword: z.string().min(8, 'Confirm your password'),
}).refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
});

export const otpSchema = z.object({
    code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code')
});

// We will add other CRUD schemas here as needed (Projects, Packages, Leads)

export const PackageSchema = z.object({
    name: z.string().min(1, "Name is required"),
    slug: z.string().min(1, "Slug is required"),
    price: z.number().nonnegative("Price must be 0 or greater"),
    discountPrice: z.number().nonnegative("Discount price must be 0 or greater").nullable().optional(),
    features: z.array(z.string()).min(1, "At least one feature is required"),
    isActive: z.boolean(),
});

export type PackageInput = z.infer<typeof PackageSchema>;

export const ProjectSchema = z.object({
    title: z.string().min(1, "Title is required"),
    slug: z.string().min(1, "Slug is required"),
    clientName: z.string().min(1, "Client name is required"),
    category: z.enum(['PLATFORM', 'E_COMMERCE', 'LANDING', 'SAAS', 'CUSTOM', 'SERVICES', 'FNB', 'RETAIL', 'CORPORATE']),
    thumbnailUrl: z.string().url("Must be a valid URL").optional().nullable().or(z.literal('')),
    description: z.string().min(10, "Description is required"),
    techStack: z.array(z.string()).min(1, "At least one tech stack item is required"),
    duration: z.string().min(1, "Duration is required"),
    testimonialQuote: z.string().optional().nullable(),
    testimonialAuthor: z.string().optional().nullable(),
    maintenanceStatus: z.enum(['ACTIVE', 'INACTIVE', 'CLIENT_MANAGED']).default('CLIENT_MANAGED'),
    domainExpiryDate: z.string().optional().nullable(),
    completionDate: z.string().optional().nullable(),
    isFeatured: z.boolean().default(false),
});

export type ProjectInput = z.infer<typeof ProjectSchema>;

export const ArticleSchema = z.object({
    title: z.string().min(1, "Title is required"),
    slug: z.string().min(1, "Slug is required"),
    content: z.string().min(1, "Content is required"),
    seoDescription: z.string().optional().nullable(),
    thumbnailUrl: z.string().url("Must be a valid URL").optional().nullable().or(z.literal('')),
    isPublished: z.boolean().default(false),
    publishedAt: z.string().optional().nullable(),
});

export type ArticleInput = z.infer<typeof ArticleSchema>;

// datetime-local inputs produce `YYYY-MM-DDTHH:mm` in local time, not RFC3339.
// The form converts the accepted value to an ISO instant before sending it.
const optionalPromoDateTime = z.string()
    .refine(
        (value) => value === '' || !Number.isNaN(new Date(value).getTime()),
        'Enter a valid date and time'
    )
    .nullable()
    .optional();

export const promoSchema = z.object({
    text: z.string().min(5, 'Promo text is required'),
    linkUrl: z.string().url('Invalid URL').nullable().optional().or(z.literal('')),
    packageId: z.number().int().positive('Invalid Package ID').nullable().optional(),
    isActive: z.boolean().default(false),
    startDate: optionalPromoDateTime,
    endDate: optionalPromoDateTime,
});

export type PromoInput = z.infer<typeof promoSchema>;
