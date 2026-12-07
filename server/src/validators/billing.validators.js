import { z } from 'zod';

export const checkoutSchema = z.object({
  plan: z.enum(['growth', 'scale'], { errorMap: () => ({ message: 'Choose a paid plan' }) }),
  period: z.enum(['monthly', 'yearly'], { errorMap: () => ({ message: 'Choose monthly or yearly billing' }) }),
});

export const verifySchema = z.object({
  razorpay_order_id: z.string().min(5).max(64),
  razorpay_payment_id: z.string().min(5).max(64),
  razorpay_signature: z.string().min(10).max(200),
});
