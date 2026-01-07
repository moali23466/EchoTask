import { getStripeSync, getUncachableStripeClient } from './stripeClient';
import { storage } from './storage';

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'Received type: ' + typeof payload + '. ' +
        'This usually means express.json() parsed the body before reaching this handler. ' +
        'FIX: Ensure webhook route is registered BEFORE app.use(express.json()).'
      );
    }

    const sync = await getStripeSync();
    await sync.processWebhook(payload, signature);
    
    const stripe = await getUncachableStripeClient();
    const webhookSecret = await sync.getWebhookSecret();
    
    if (webhookSecret) {
      try {
        const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
        
        if (event.type === 'checkout.session.completed') {
          const session = event.data.object as any;
          const userId = session.metadata?.userId;
          const subscriptionId = session.subscription;
          const customerId = session.customer;
          
          if (userId && subscriptionId) {
            await storage.updateUserStripeInfo(userId, {
              stripeCustomerId: customerId,
              stripeSubscriptionId: subscriptionId,
            });
            console.log(`[stripe] Updated subscription for user ${userId}: ${subscriptionId}`);
          }
        }
        
        if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
          const subscription = event.data.object as any;
          const customerId = subscription.customer;
          
          const customers = await stripe.customers.list({ limit: 1 });
          const customer = await stripe.customers.retrieve(customerId as string) as any;
          const userId = customer?.metadata?.userId;
          
          if (userId) {
            if (event.type === 'customer.subscription.deleted') {
              await storage.updateUserStripeInfo(userId, {
                stripeSubscriptionId: undefined,
              });
              console.log(`[stripe] Removed subscription for user ${userId}`);
            } else {
              await storage.updateUserStripeInfo(userId, {
                stripeSubscriptionId: subscription.id,
              });
              console.log(`[stripe] Updated subscription for user ${userId}: ${subscription.id}`);
            }
          }
        }
      } catch (err) {
        console.error('[stripe] Webhook signature verification failed:', err);
      }
    }
  }
}
