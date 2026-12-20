import React, {useState} from 'react';
import {hospitalAPI} from '../services/api';

const blank = {name:'', city:''};
export default function HospitalManager({styles,hospitals,refresh,notify}) {
  const [form, set] = useState(blank);
  const [busy, wait] = useState(false);
  async function save(removeId) {
    if (removeId && !window.confirm('Delete this hospital?')) return;
    wait(true);
    try {
      const data = {name:form.name.trim(), city:form.city.trim()};
      if (removeId) await hospitalAPI.remove(removeId);
      else if (!data.name || !data.city) throw Error('Missing name or city');
      else if (form.id) await hospitalAPI.update(form.id,data);
      else await hospitalAPI.create(data);
      set(blank);
      await refresh();
      notify(removeId ? 'Hospital deleted.' : 'Hospital saved.');
    } catch(e) {
      notify(e.response?.data?.error || 'Could not save hospital. Check its name and city.', 'error');
    } finally { wait(false); }
  }
  return <section style={styles.tableCard}>
    <h3 style={styles.formTitle}>Hospitals</h3>
    <form onSubmit={e=>{e.preventDefault();save();}}>
      <label>Hospital name<input style={styles.input} value={form.name} required onChange={e=>set({...form,name:e.target.value})}/></label>
      <label>City<input style={styles.input} value={form.city} required onChange={e=>set({...form,city:e.target.value})}/></label>
      <button style={styles.addBtn} disabled={busy}>{form.id?'Save hospital':'Add hospital'}</button>
      {form.id && <button type="button" onClick={()=>set(blank)}>Cancel</button>}
    </form>
    <div style={styles.tableWrapper}><table style={styles.table}><tbody>{hospitals.map(h=><tr key={h.id}>
      <td style={styles.td}>{h.name}</td><td style={styles.td}>{h.city}</td>
      <td style={styles.td}><button style={styles.editBtn} onClick={()=>set(h)}>Edit</button>
        <button style={styles.deleteBtn} disabled={busy} onClick={()=>save(h.id)}>Delete</button></td>
    </tr>)}</tbody></table></div>
  </section>;
}

export function ScheduleFields({styles,hospitals,form,update}) {
  return <>
    <label style={styles.label}>Hospital
      <select style={styles.input} value={form.hospitalId}
        onChange={e=>update({...form,hospitalId:e.target.value})}>
        <option value="">No hospital assigned</option>
        {hospitals.map(h=><option key={h.id} value={h.id}>{h.name} - {h.city}</option>)}
      </select>
    </label>
    <label style={styles.label}>Appointment times (24-hour)
      <input style={styles.input} value={form.availableTimeSlots} placeholder="09:00, 09:30"
        onChange={e=>update({...form, availableTimeSlots:e.target.value})} required />
    </label>
  </>;
}
