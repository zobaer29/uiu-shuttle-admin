"use client";
import {FormEvent,useEffect,useMemo,useState} from 'react';
import {AdminShell,adminFetch,DataTable,useApi} from '../admin-shell';
type Trip={id:string;route_name:string;registration_number:string;direction:string;status:string;passenger_count:number|null;capacity:number;occupancy_version:number};
type Route={id:string;name:string};
type Bus={id:string;registration_number:string};
type Driver={id:string;full_name:string};
type Assignment={id:string;driver_id:string;bus_id:string;route_id:string;route_name:string;registration_number:string;direction:string};
type Student={id:string;university_id:string;full_name:string;email:string|null};
type StudentLocation={latitude:string;longitude:string;accuracy_meters:string|null;recorded_at:string}|null;
export default function TripsPage(){
 const {data,error,reload}=useApi<Trip[]>('/trips/active');
 const {data:assignments,reload:reloadAssignments}=useApi<Assignment[]>('/assignments');
 const {data:routes}=useApi<Route[]>('/routes'),{data:buses}=useApi<Bus[]>('/buses'),{data:drivers}=useApi<Driver[]>('/drivers'),{data:students}=useApi<Student[]>('/students');
 const [message,setMessage]=useState(''),[pending,setPending]=useState(false);
 async function mutate(path:string,method:string,body?:object){
  if(pending)return;setPending(true);
  try{const response=await adminFetch(path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
   if(!response.ok){const result=await response.json();throw new Error(typeof result.message==='string'?result.message:'Request rejected');}
   reload();reloadAssignments();setMessage('Saved');
  }catch(error){setMessage(error instanceof Error?error.message:'Request failed');}finally{setPending(false);}
 }
 function assign(event:FormEvent<HTMLFormElement>){event.preventDefault();void mutate('/assignments','POST',Object.fromEntries(new FormData(event.currentTarget)));}
 return <AdminShell title="Trips and assignments"><p>Choose driver, bus, route and direction explicitly. Complete or cancel a trip before deactivating its assignment.</p>
 <form className="inline-form" onSubmit={assign}><select name="driverId" required defaultValue=""><option value="" disabled>Driver</option>{drivers?.map(driver=><option key={driver.id} value={driver.id}>{driver.full_name}</option>)}</select><select name="busId" required defaultValue=""><option value="" disabled>Bus</option>{buses?.map(bus=><option key={bus.id} value={bus.id}>{bus.registration_number}</option>)}</select><select name="routeId" required defaultValue=""><option value="" disabled>Route</option>{routes?.map(route=><option key={route.id} value={route.id}>{route.name}</option>)}</select><select name="direction" required defaultValue=""><option value="" disabled>Direction</option><option value="outbound">Outbound</option><option value="return">Inbound / return</option></select><button disabled={pending}>Create assignment</button></form>
 <h2>Active assignments</h2>{assignments?.map(assignment=><div key={assignment.id}><span>{drivers?.find(driver=>driver.id===assignment.driver_id)?.full_name} · {assignment.route_name} · {assignment.registration_number} · {assignment.direction}</span><button disabled={pending} onClick={()=>void mutate('/trips','POST',{driverId:assignment.driver_id,busId:assignment.bus_id,routeId:assignment.route_id,direction:assignment.direction})}>Start trip</button><button disabled={pending} onClick={()=>void mutate(`/assignments/${assignment.id}`,'DELETE')}>Deactivate</button></div>)}
 <h2>Active trips</h2><button onClick={reload}>Refresh</button><p>{message||error}</p><DataTable columns={['Route','Bus','Direction','Count / capacity']} rows={(data??[]).map(trip=>[trip.route_name,trip.registration_number,trip.direction,`${trip.passenger_count??'Unknown'} / ${trip.capacity}`])}/>
 {data?.map(trip=><div key={trip.id}><span>{trip.route_name}</span><button disabled={pending} onClick={()=>void mutate(`/trips/${trip.id}/end`,'PUT')}>End</button><button disabled={pending} onClick={()=>void mutate(`/trips/${trip.id}/cancel`,'PUT')}>Cancel</button><form onSubmit={event=>{event.preventDefault();const value=new FormData(event.currentTarget).get('count');void mutate(`/trips/${trip.id}/occupancy`,'POST',{passengerCount:Number(value),expectedVersion:trip.occupancy_version});}}><input aria-label="Actual passenger count" name="count" type="number" min="0" max={trip.capacity} required/><button disabled={pending}>Save actual count</button></form></div>)}
 <StudentLocationPanel students={students??[]}/></AdminShell>;
}

function StudentLocationPanel({ students }: { students: Student[] }) {
  const [query, setQuery] = useState("");
  const [studentId, setStudentId] = useState("");
  const [location, setLocation] = useState<StudentLocation>(null);
  const matches = useMemo(() => students.filter((student) => `${student.full_name} ${student.university_id} ${student.email ?? ""}`.toLowerCase().includes(query.toLowerCase())), [query, students]);

  useEffect(() => {
    if (!studentId) {
      setLocation(null);
      return;
    }
    setLocation(null);
    let active = true;
    const load = () => adminFetch(`/students/${studentId}/location`).then((response) => {if(!response.ok)throw new Error('Location unavailable');return response.json();}).then((nextLocation: StudentLocation) => {
      if (active) setLocation(previous => previous && nextLocation && Date.parse(previous.recorded_at)>Date.parse(nextLocation.recorded_at) ? previous : nextLocation);
    }).catch(() => { if (active) setLocation(null); });
    load();
    const interval = window.setInterval(load, 3000);
    return () => { active = false; window.clearInterval(interval); };
  }, [studentId]);

  return <section className="panel student-location-panel"><div className="panel-heading"><div><h2>Find student location</h2><p className="page-intro">Latest recorded position refreshes every 3 seconds; a record older than 30 seconds is stale.</p></div></div><input className="student-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, student ID, or email" /><select className="student-select" value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">Select a student</option>{matches.map((student) => <option key={student.id} value={student.id}>{student.full_name} · {student.university_id}</option>)}</select>{studentId && location ? <div className="location-result"><strong>{Date.now()-Date.parse(location.recorded_at)>30000?'Stale location':'Recent location'}</strong><span>Latitude: {Number(location.latitude).toFixed(7)}</span><span>Longitude: {Number(location.longitude).toFixed(7)}</span><span>Accuracy: {location.accuracy_meters ? `${Number(location.accuracy_meters).toFixed(1)} m` : "Unknown"}</span><span>Updated: {new Date(location.recorded_at).toLocaleTimeString()}</span><a href={`https://www.google.com/maps?q=${location.latitude},${location.longitude}`} target="_blank" rel="noreferrer">Open precise location in map</a></div> : studentId ? <p className="empty-state">No recent location received from this student.</p> : <p className="empty-state">Choose a student to track their latest location.</p>}</section>;
}
