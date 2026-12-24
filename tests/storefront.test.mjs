import test from 'node:test';
import assert from 'node:assert/strict';
import { startingPrice, productPrice, PRODUCT_SIZES } from '../lib/catalog.ts';
import { manualDetails,paymentDecision } from '../lib/payment-policy.ts';
import { mayAccess } from '../lib/access.ts';
import { PIPELINE_STEPS } from '../lib/types.ts';

test('catalogue ignores unavailable products, quotes and stale base prices',()=>{
 const cat={basePrice:1700,sizes:[{price:3200},{price:2500}]};
 const rows=[cat,{basePrice:0},{isActive:false,basePrice:150},{basePrice:3000}];
 assert.equal(startingPrice(rows),'From ₹2,500');
 cat.sizes[1].price=3500;
 assert.equal(productPrice(cat),'From ₹3,200');
 assert.equal(startingPrice(rows),'From ₹3,000');
 assert.equal(startingPrice([{basePrice:0}]),'');
 assert.deepEqual(PRODUCT_SIZES.map(s=>s.price),[2500,3200,2500,3200]);
});
test('optional manual receipt fields',()=>{
 assert.deepEqual(manualDetails(),{method:'',reference:'',date:''});
 assert.equal(manualDetails({method:' UPI ',reference:'123',date:'2025-01-02'}).method,'UPI');
 for(const date of ['2025-02-29','2050-12-01','bad'])assert.equal(manualDetails({date}),null);
 assert.equal(manualDetails({reference:'a'.repeat(81)}),null);
});
test('only a matching provider capture settles once',()=>{
 const intent={provider_order:'provider',order_id:'order',stage:'advance',paise:250000,payment_id:null,refunded_paise:0};
 const p={id:'receipt',order_id:'provider',amount:250000,currency:'INR',captured:true,status:'captured'};
 const result=patch=>paymentDecision(intent,{...p,...patch},'receipt');
 assert.equal(result({}),'capture');
 assert.equal(result({status:'authorized',captured:false}),'pending');
 for(const patch of [{currency:'USD'},{amount:260000},{id:'other'},{order_id:'other'}])assert.equal(result(patch),'mismatch');
 intent.payment_id=p.id;
 assert.equal(result({}),'recorded');
 assert.equal(result({amount_refunded:250000}),'refund');
});
test('tracking links only grant access to guest orders',()=>{
 const o={id:'order',userId:'owner',trackingToken:'link'};
 assert.ok(mayAccess({id:'owner',role:'customer'},o));
 assert.ok(!mayAccess(null,o,'link'));
 assert.ok(!mayAccess({id:'someone',role:'customer'},o));
 assert.ok(mayAccess(null,{...o,userId:'u_guest'},'link'));
 assert.ok(!mayAccess(null,{...o,userId:null},o.id));
});
test('five production stages, including legacy orders',()=>{
 assert.equal(PIPELINE_STEPS.length,5);
 assert.equal(PIPELINE_STEPS[2].statuses.includes('approved'),true);
});
