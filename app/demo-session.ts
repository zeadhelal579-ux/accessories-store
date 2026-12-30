import { config, products, gifts, govs, catalog } from "./demo-catalog";
import type { Address, Cart, Line, Order, Product, User } from "./types";

const storageKey = "luma-deploy-v1";
export const demoPhone = "01000000000";
type DemoOrder = Order & { phone: string };
type State = { cart: Cart; user: User; wishes: number[]; orders: DemoOrder[]; addresses: Address[]; stock: Record<number,number>; alerts: number[]; keys: Record<string,string> };
const emptyCart = (): Cart => ({
  items: [], coupon:"", coupon_valid:true, message:"", gift_id:null, card_id:null,
  unavailable:false, totals:{subtotal:0,shipping:0,discount:0,wrapping:0,total:0}
});
const line = (p: Product, id: number, quantity: number): Line => {
  const variant = p.variants.find(v=>v.id===id)!;
  return {id,product_id:p.id,name:p.name,en:p.en,slug:p.slug,size:variant.size,image:p.image,price:variant.price,quantity};
};
function sampleOrder(index: number, status: string): DemoOrder {
  const selected = [products[index], products[(index+3)%products.length]];
  const items = selected.map(p=>line(p,p.variants[0].id,1));
  const total = items.reduce((sum,item)=>sum+item.price,0);
  const statuses = ["awaiting_confirmation","confirmed","preparing","shipped","delivered"];
  const timeline = statuses.slice(0,statuses.indexOf(status)+1).map((s,i)=>({status:s,time:new Date(2026,11,12+index+i,10).toISOString()}));
  return {number:"LUMADEMO"+(1001+index),items,total,status,method:"cod",paid:status==="delivered",submitted:false,tracking:status==="shipped"?"DEMO-50812":"",timeline,returned:false,review_token:status==="delivered"?"demo-"+(1001+index):undefined,phone:demoPhone};
}
function initial(): State {
  const states=Array.from({length:12},(_,i)=>["delivered","shipped","preparing","confirmed","awaiting_confirmation"][i%5]);
  return {
    cart:emptyCart(),user:{},wishes:[1,5,7],
    orders:states.map((status,i)=>sampleOrder(i,status)),
    addresses:[{id:1,data:{street:"١٢ شارع العرض — عنوان تجريبي",landmark:"بجوار الحديقة",governorate_id:govs[0].id,governorate:govs[0].name,area_id:govs[0].areas[0].id}}],
    stock:Object.fromEntries(products.flatMap(p=>p.variants.map(v=>[v.id,v.max_quantity]))),
    alerts:[],keys:{}
  };
}
function load(): State {
  try {
    const value=sessionStorage.getItem(storageKey);
    return value ? JSON.parse(value) as State : initial();
  } catch { return initial(); }
}
function save(state: State) {
  sessionStorage.setItem(storageKey,JSON.stringify(state));
}
function totals(cart: Cart) {
  const subtotal=cart.items.reduce((sum,item)=>sum+item.price*item.quantity,0);
  const discount=cart.coupon==="LUMA10"?Math.round(subtotal*.1):0;
  const wrapping=(gifts.boxes.find(g=>g.id===cart.gift_id)?.price||0)+(gifts.cards.find(g=>g.id===cart.card_id)?.price||0);
  cart.totals={subtotal,discount,wrapping,shipping:0,total:subtotal-discount+wrapping};
  return cart;
}
function checkout(state: State, data: Record<string,unknown>, key?: string) {
  if (key && state.keys[key]) return state.orders.find(o=>o.number===state.keys[key])!;
  const cart=totals(state.cart);
  if (!cart.items.length) throw Error("OUT_OF_STOCK");
  const customer=data.customer as Record<string,string>;
  const address=data.address as Record<string,unknown>|undefined;
  const govId=Number(address?.governorate_id||state.addresses.find(a=>a.id===Number(data.address_id))?.data.governorate_id);
  if (!govs.some(g=>g.id===govId)) throw Error("NOT_FOUND");
  const shipping=cart.totals.subtotal-cart.totals.discount<config.free_shipping?(govs.find(g=>g.id===govId)?.fee||0):0;
  const total=cart.totals.total+shipping;
  if (Number(data.expected_total)!==total) throw Error("PRICE_CHANGED");
  for (const item of cart.items) {
    if (item.quantity>(state.stock[item.id]??0)) throw Error("OUT_OF_STOCK");
  }
  for (const item of cart.items) state.stock[item.id]-=item.quantity;
  const order: DemoOrder={number:"LUMA"+Date.now(),items:cart.items,total,status:"awaiting_confirmation",method:"cod",paid:false,submitted:false,tracking:"",timeline:[{status:"awaiting_confirmation",time:new Date().toISOString()}],returned:false,phone:String(customer?.phone||demoPhone)};
  state.orders.unshift(order);
  state.cart=emptyCart();
  if(key)state.keys[key]=order.number;
  return order;
}
export function enterDemo() {
  const state=load();
  state.user={phone:demoPhone,name:"Luma Demo",marketing:false};
  save(state);
}
export function resetDemo() { sessionStorage.removeItem(storageKey); }
export async function demoApi<T>(path:string,method="GET",input?:unknown,key?:string):Promise<T>{
  const state=load(), cart=state.cart;
  const data = (input instanceof FormData ? Object.fromEntries(input.entries()) : input || {}) as Record<string,unknown>;
  const route=path.split("?")[0], parts=route.split("/");
  let result:unknown;
  if (route==="cart") {
    if(method==="DELETE")state.cart=emptyCart();
    result=totals(state.cart);
  } else if (route==="cart/items"||route.startsWith("cart/items/")) {
    const id=Number(parts[2]||data.variant_id);
    const product=products.find(p=>p.variants.some(v=>v.id===id));
    if(!product)throw Error("NOT_FOUND");
    const current=cart.items.find(i=>i.id===id);
    const quantity=method==="DELETE"?0:method==="PATCH"?Number(data.quantity):(current?.quantity||0)+Number(data.quantity||1);
    if(quantity>(state.stock[id]??0)||quantity<0)throw Error("OUT_OF_STOCK");
    cart.items=cart.items.filter(i=>i.id!==id);
    if(quantity)cart.items.push(line(product,id,quantity));
    result=totals(cart);
  } else if (route==="cart/coupon") {
    if(method!=="DELETE"&&String(data.code).toUpperCase()!=="LUMA10")throw Error("INVALID_COUPON");
    cart.coupon=method==="DELETE"?"":"LUMA10";
    result=totals(cart);
  } else if(route==="cart/gift") {
    const gift=gifts.boxes.find(g=>g.id===Number(data.gift_id));
    if(gift&&cart.items.reduce((sum,i)=>sum+i.quantity,0)>gift.capacity)throw Error("GIFT_CAPACITY");
    cart.gift_id=gift?.id||null;cart.card_id=Number(data.card_id)||null;cart.message=String(data.message||"");
    result=totals(cart);
  } else if(route==="auth/me") result=state.user;
  else if(route==="auth/otp/request") result={demo_code:"123456"};
  else if(route==="auth/otp/verify"){
    if(data.code!=="123456")throw Error("INVALID_OTP");
    state.user={phone:demoPhone,name:"Luma Demo",marketing:false};result=state.user;
  } else if(route==="auth/logout"){state.user={};result={ok:true};}
  else if(route==="wishlist"||route.startsWith("wishlist/")){
    const id=Number(parts[1]||data.product_id);
    if(method==="POST"&&!state.wishes.includes(id))state.wishes.push(id);
    if(method==="DELETE")state.wishes=state.wishes.filter(x=>x!==id);
    result=products.filter(p=>state.wishes.includes(p.id));
  } else if(route==="gift/finder"){
    const filter=new URLSearchParams({category:String(data.category),collection:String(data.style),max_price:String(data.budget)});
    result=catalog(filter).items;
  } else if(route==="stock-alerts"){state.alerts.push(Number(data.variant_id));result={ok:true};}
  else if(route==="checkout")result=checkout(state,data,key);
  else if(route==="orders/track"){
    result=state.orders.find(o=>o.number===String(data.number)&&o.phone===String(data.phone));
    if(!result)throw Error("NOT_FOUND");
  } else if(route==="me/orders")result=state.orders.filter(o=>o.phone===demoPhone);
  else if(route.startsWith("orders/")||route.startsWith("me/orders/")){
    const number=parts[0]==="me"?parts[2]:parts[1];
    const order=state.orders.find(o=>o.number===number);
    if(!order)throw Error("NOT_FOUND");
    if(parts.at(-1)==="return")order.returned=true;
    result=order;
  } else if(route==="me/rewards")result=[{code:"LUMA10",percent:10,share:true}];
  else if(route==="me"&&method==="PATCH"){state.user={...state.user,name:String(data.name||""),marketing:!!data.marketing};result=state.user;}
  else if(route==="me/addresses"||route.startsWith("me/addresses/")){
    const id=Number(parts[2])||Date.now();
    if(method==="DELETE")state.addresses=state.addresses.filter(a=>a.id!==id);
    else if(method==="POST"||method==="PATCH"){
      const gov=govs.find(g=>g.id===Number(data.governorate_id));
      if(!gov)throw Error("NOT_FOUND");
      const address:Address={id,data:{street:String(data.street),landmark:String(data.landmark),governorate_id:gov.id,governorate:gov.name,area_id:Number(data.area_id)}};
      state.addresses=[...state.addresses.filter(a=>a.id!==id),address];
    }
    result=state.addresses;
  } else if(route==="reviews/prepare") {
    const token = new URLSearchParams(path.split("?")[1]).get("token");
    const order = state.orders.find(o=>o.review_token===token);
    if(!order)throw Error("NOT_FOUND");
    result=order.items;
  }
  else if(route==="reviews")result={ok:true};
  else throw Error("NOT_FOUND");
  save(state);
  return result as T;
}
