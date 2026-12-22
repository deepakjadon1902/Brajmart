import { Router } from 'express';

const router = Router();
const retiredPayUResponse = (_req: unknown, res: { status: (code: number) => { json: (body: unknown) => unknown } }) => {
  return res.status(410).json({
    code: 'PAYMENT_UNAVAILABLE',
    message: 'PayU has been retired. Use Cashfree at checkout for online payments.',
  });
};

// Keep these endpoints explicit so an old frontend, bookmark, or provider
// callback cannot revive PayU or settle an order outside the Cashfree policy.
router.post(['/create-order', '/retry', '/callback'], retiredPayUResponse);

/* istanbul ignore next -- retained only as a clear route-level retirement guard */
router.all('*', (_req, res) => {
  return res.status(410).json({
    code: 'PAYMENT_UNAVAILABLE',
    message: 'PayU has been retired. Use Cashfree at checkout for online payments.',
  });
});

export default router;
