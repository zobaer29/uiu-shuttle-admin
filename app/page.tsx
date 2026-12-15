"use client";
import {AdminShell,DataTable,useApi} from './admin-shell';
type Trip={id:string;route_name:string;registration_number:string;direction:string;passenger_count:number|null;capacity:number};
export default function Dashboard(){
 const {data,error,reload}=useApi<Trip[]>('/trips/active');
 return <AdminShell title="Operations overview"><p className="page-intro">Server snapshot. Passenger counts are driver reports, not total ridership.</p><button onClick={reload}>Refresh snapshot</button>{error?<p>{error}</p>:<><p>{data===null?'Loading…':`${data.length} active trips`}</p><DataTable columns={['Route','Bus','Direction','Reported count']} rows={(data??[]).map(trip=>[trip.route_name,trip.registration_number,trip.direction==='return'?'Inbound / return':'Outbound',`${trip.passenger_count??'Unknown'} / ${trip.capacity}`])}/></>}<a href="/trips">Manage trips and assignments</a><p><a href="/schedules">Manage schedules</a></p></AdminShell>;
}
