import { createFileRoute } from '@tanstack/react-router';

// Public endpoint: the payment provider calls it. Every request is signature-checked before anything is credited.
export const Route = createFileRoute('/api/public/payments/webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = new URL(request.url).searchParams.get('env');
        if (env !== 'sandbox' && env !== 'live') return Response.json({ received: true, ignored: 'invalid env' });
        try {
          const { verifyWebhook } = await import('@/lib/stripe.server');
          const event = await verifyWebhook(request, env);
          const { settleCheckoutSession, expireCheckoutSession } = await import('@/lib/funding.server');
          if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') await settleCheckoutSession(event.data.object, env);
          else if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') await expireCheckoutSession(event.data.object);
          return Response.json({ received: true });
        } catch (error) {
          console.error('Payments webhook error:', error instanceof Error ? error.message : 'unknown');
          return new Response('Webhook error', { status: 400 });
        }
      },
    },
  },
});
