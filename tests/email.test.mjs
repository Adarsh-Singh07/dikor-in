import test from 'node:test';
import assert from 'node:assert/strict';
import {sendOtpEmail} from '../lib/email.ts';

test('DIKOR sender and sign-in codes stay separate from the subject', async t => {
  const before={...process.env};
  t.after(()=>{process.env=before});
  process.env.RESEND_API_KEY='local-fixture';
  const messages=[];
  t.mock.method(globalThis,'fetch',async (_,options)=>{
    messages.push(JSON.parse(options.body));
    return Response.json({id:'test'});
  });
  for (const minutes of [5,10]) {
    process.env.RESEND_FROM_EMAIL=minutes===5?'support@dikor.in':'Studio <support@dikor.in>';
    await sendOtpEmail({to:'customer@example.com',otp:'045792',minutes});
    const message=messages.at(-1);
    assert.equal(message.from,'DIKOR <support@dikor.in>');
    assert.equal(message.subject,'Your DIKOR sign-in code');
    assert.ok(message.html.includes('045792'));
    assert.ok(message.html.includes(minutes+' minutes'));
    assert.ok(message.html.includes('https://dikor.in/brand/dikor-mark.png'));
  }
});
