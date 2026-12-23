import mongoose, { Document, Schema } from 'mongoose';

export const JOB_CATEGORIES = [
	'Web Development',
	'AI / ML',
	'Mobile Development',
	'Engineering',
	'Design',
	'Data Science',
	'Marketing',
	'Finance',
	'Operations',
	'Product',
	'Customer Support',
] as const;
export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance'] as const;
export const EXPERIENCE_LEVELS = ['Entry level', 'Mid level', 'Senior', 'Lead'] as const;
export const CURRENCIES = ['USD', 'PKR', 'GBP', 'EUR', 'AED'] as const;

export interface IJobListing extends Document {
	title: string;
	company: string;
	location: string;
	category: (typeof JOB_CATEGORIES)[number];
	skills: string[];
	description: string;
	requirements: string[];
	salary?: string;
	jobType?: (typeof JOB_TYPES)[number];
	experienceLevel?: (typeof EXPERIENCE_LEVELS)[number];
	salaryMin?: number;
	salaryMax?: number;
	currency?: (typeof CURRENCIES)[number];
	applyUrl?: string;
	deadline?: Date;
	// Listings created before this field existed have no status and count as live. 'draft' is hidden from users.
	status?: 'live' | 'draft';
	createdAt: Date;
	updatedAt: Date;
}

const JobListingSchema = new Schema<IJobListing>(
	{
		title: { type: String, required: true, trim: true },
		company: { type: String, required: true, trim: true },
		location: { type: String, required: true, trim: true },
		category: { type: String, required: true, enum: JOB_CATEGORIES },
		skills: [{ type: String, required: true, trim: true }],
		description: { type: String, required: true, trim: true },
		requirements: [{ type: String, trim: true }],
		salary: { type: String, trim: true },
		jobType: { type: String, enum: JOB_TYPES },
		experienceLevel: { type: String, enum: EXPERIENCE_LEVELS },
		salaryMin: { type: Number, min: 0 },
		salaryMax: { type: Number, min: 0 },
		currency: { type: String, enum: CURRENCIES },
		applyUrl: { type: String, trim: true },
		deadline: { type: Date },
		status: { type: String, enum: ['live', 'draft'], default: 'live' },
	},
	{ timestamps: true }
);

JobListingSchema.index({ title: 'text', company: 'text', skills: 'text' });

export default mongoose.model<IJobListing>('JobListing', JobListingSchema);
