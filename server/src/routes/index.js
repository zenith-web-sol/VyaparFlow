import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import categoryRoutes from './category.routes.js';
import productRoutes from './product.routes.js';
import stockRoutes from './stock.routes.js';
import customerRoutes from './customer.routes.js';
import supplierRoutes from './supplier.routes.js';
import purchaseRoutes from './purchase.routes.js';
import orderRoutes from './order.routes.js';
import teamRoutes from './team.routes.js';
import activityRoutes from './activity.routes.js';
import notificationRoutes from './notification.routes.js';
import ratesRoutes from './rates.routes.js';
import billingRoutes from './billing.routes.js';
import businessRoutes from './business.routes.js';
import analyticsRoutes, { dashboardRouter } from './analytics.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/stock-movements', stockRoutes);
router.use('/customers', customerRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/orders', orderRoutes);
router.use('/business', businessRoutes);
router.use('/billing', billingRoutes);
router.use('/rates', ratesRoutes);
router.use('/team', teamRoutes);
router.use('/activity', activityRoutes);
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRouter);
router.use('/analytics', analyticsRoutes);
// Later milestones mount their routes here (customers, suppliers, orders, ...).

export default router;
