type Viewer={id:string;role:string}|null;
type Owned={id:string;userId?:string|null;trackingToken?:string|null};
export function mayAccess(user:Viewer,order:Owned,token?:string|null){
  if(user?.role==="admin" || (user && user.id===order.userId)) return true;
  const guest=!order.userId || order.userId==="u_guest";
  return !!(guest && token && token!==order.id && token===order.trackingToken);
}
