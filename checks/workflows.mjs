// Run on a development machine after building both projects. Only loopback connections are used by the app.
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {randomUUID,randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {MongoMemoryServer} from 'mongodb-memory-server-core'
import {MongoClient} from 'mongodb'
import {simpleParser} from 'mailparser'
import {chromium} from 'playwright-core'

const host='127.0.0.1',api='http://127.0.0.1:18883'
const messages=[]
let refreshes=0, sends=0, rejectOnce=0, failRefresh=false
const inbox=createServer(async(req,res)=>{
 try {
  const chunks=[]
  for await (const chunk of req) chunks.push(chunk)
  const body=Buffer.concat(chunks).toString()
  const reply=(status,payload)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(payload))
  assert.equal(req.method,'POST')
  if(req.url==='/token'){
   assert.match(req.headers['content-type'],/^application\/x-www-form-urlencoded/)
   assert.deepEqual(Object.fromEntries(new URLSearchParams(body)),{
    grant_type:'refresh_token',client_id:'fixture-client',client_secret:'fixture+secret&',refresh_token:'fixture/refresh='
   })
   refreshes++
   if(failRefresh)return reply(400,{error:'invalid_grant',error_description:'provider-private-detail'})
   return reply(200,{access_token:'mock-'+refreshes,expires_in:3600,token_type:'Bearer'})
  }
  assert.equal(req.url,'/gmail/v1/users/me/messages/send')
  assert.match(req.headers['content-type'],/^application\/json/)
  assert.equal(req.headers.authorization,'Bearer mock-'+refreshes)
  sends++
  if(rejectOnce){
   const status=rejectOnce
   rejectOnce=0
   return reply(status,{error:{message:'provider-private-detail'}})
  }
  const {raw}=JSON.parse(body)
  assert.match(raw,/^[a-zA-Z0-9_-]+$/)
  const mail=await simpleParser(Buffer.from(raw,'base64url'))
  assert.equal(mail.from.value[0].address,'fixture@example.invalid')
  assert.equal(mail.to.value.length,1)
  assert.match(mail.to.value[0].address,/@example\.invalid$/)
  assert.ok(mail.html)
  messages.push(mail)
  return reply(200,{id:'mail-'+messages.length})
 } catch(err) {
  errors.push('Invalid Gmail request: '+err.message)
  res.writeHead(500).end()
 }
})
const code=()=>{
 const match=String(messages.at(-1)?.html).match(/>\s*(\d{6})\s*</)
 assert.ok(match,'Expected a six-digit code in the local email')
 return match[1]
}
const password=randomUUID(),newPassword=randomUUID()
const patient='patient@example.invalid',doctor='doctor@example.invalid',admin='admin@example.invalid'
const names=['Admin Demo','Patient Demo']
let db,client,java,browser,url
const errors=[]
const at=async(page,path)=>{await page.goto(url+path)}
const button=(page,name)=>page.getByRole('button',{name}).first()
const act=(page,name)=>button(page,name).click()
const show=(page,name)=>page.getByText(name,{exact:true}).first().waitFor()
async function login(page,email,pw,path){
 await at(page,'/login')
 if(email===doctor)await act(page,/Doctor/)
 await page.locator('input[type=email]').fill(email)
 await page.locator('input[type=password]').fill(pw)
 await page.locator('button[type=submit]').click()
 await page.waitForURL(url+path)
 await page.reload()
 await page.waitForURL(url+path)
 await page.waitForFunction(()=>localStorage.getItem('token')?.split('.').length===3)
}
async function call(path,data,token,method=data?'POST':'GET',status=200){
 const res=await fetch(api+'/api/'+path,{method,headers:{'content-type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined})
 assert.equal(res.status,status,method+' '+path+' returned '+res.status)
 return status===200?res.json():null
}
const auth=async page=>page.evaluate(()=>localStorage.getItem('token'))
const reg=(name,email)=>({name,email,password,age:25,phone:'5550123456'})
const tomorrow=new Date(Date.now()+2*86400000).toISOString().slice(0,10)
const times=['09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30']
const booking=(id,time)=>({doctorId:id,appointmentDate:tomorrow,appointmentTime:time,patientEmail:patient,patientName:names[1],patientAge:25,patientPhone:'5550123456',healthIssue:'Routine visit'})
let stage='launch'
try{
 url=api
 inbox.listen(0,host);await once(inbox,'listening')
 db=await MongoMemoryServer.create({instance:{ip:host}})
 client=await MongoClient.connect(db.getUri())
 const local=client.db('medibook_test')
 const bookings=local.collection('appointments')
 await bookings.createIndex({doctorId:1,appointmentDate:1,appointmentTime:1},{unique:true})
 await bookings.insertOne({doctorId:'legacy',appointmentDate:tomorrow,appointmentTime:'12:30',tokenNumber:38,status:'CANCELLED'})
 const env={
  PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,TMP:process.env.TMP,
  PORT:'18883',SERVER_ADDRESS:host,RENDER_EXTERNAL_URL:url,
  SPRING_DATA_MONGODB_URI:db.getUri(),MEDIBOOK_DATABASE:'medibook_test',
  JWT_SECRET:randomBytes(48).toString('hex'),MEDIBOOK_MIGRATE_SLOT_INDEX:'true',
  GMAIL_SENDER:'fixture@example.invalid',GMAIL_CLIENT_ID:'fixture-client',
  GMAIL_CLIENT_SECRET:'fixture+secret&',GMAIL_REFRESH_TOKEN:'fixture/refresh=',
  GMAIL_FIXTURE_PORT:String(inbox.address().port)
 }
 java=spawn('java',['@../hospitalsystem/runtime.args','-jar','../hospitalsystem/target/hospitalsystem-0.0.1-SNAPSHOT.jar'],{windowsHide:true,env})
 let log=''
 for(const pipe of [java.stdout,java.stderr])pipe.on('data',b=>{log=(log+b).slice(-30000)})
 for(let i=0;i<320&&!log.includes('Started HospitalsystemApplication')&&java.exitCode===null;i++)await delay(250)
 if(!log.includes('Started HospitalsystemApplication'))throw Error('Server startup failed '+log.split('\n').filter(l=>l.includes('Caused by:')).slice(-2).join(' ').slice(0,330))
 assert.ok((await bookings.indexes()).some(x=>x.name==='active_slot_v2'&&x.unique))
 console.log('Local API, test inbox, MongoDB and legacy slot migration ready')
 stage='health, bundled website and Gmail failures'
 assert.deepEqual(await (await fetch(api+'/healthz')).json(),{status:'up'})
 const shell=await (await fetch(api+'/')).text()
 assert.match(shell,/static\/js\/main\./)
 assert.equal(await (await fetch(api+'/my-appointments')).text(),shell)
 const missing=await fetch(api+'/api/not-a-route')
 assert.ok(!missing.ok && !(await missing.text()).includes('<html'))
 const failureUser=reg('Mail Fail','failure@example.invalid')
 failRefresh=true
 await call('auth/register',failureUser,null,'POST',400)
 assert.equal(refreshes,1)
 assert.equal(sends,0)
 failRefresh=false
 rejectOnce=429
 await call('auth/register',failureUser,null,'POST',400)
 assert.equal(sends,1)
 assert.equal(refreshes,2)
 assert.equal(await local.collection('patients').countDocuments({email:failureUser.email}),0)
 assert.equal(messages.length,0)
 rejectOnce=401
 console.log('Health, bundled UI, invalid OAuth grant, rate limit and registration rollback passed')
 stage='create test admin'
 await call('auth/register',reg(names[0],admin))
 assert.equal(refreshes,3)
 assert.equal(sends,3)
 assert.equal(messages.length,1)
 assert.equal(messages[0].to.value[0].address,admin)
 await call('auth/verify-email',{email:admin,otp:code()})
 await local.collection('patients').updateOne({email:admin},{$set:{role:'ROLE_ADMIN'}})
 browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
 async function tab(){
  const p=await browser.newPage({viewport:{width:1440,height:1050}})
  p.setDefaultTimeout(8500)
  await p.route('**/*',r=>[url,api].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
  p.on('dialog',d=>d.accept())
  p.on('pageerror',e=>{errors.push(e.message); console.error(e.message.slice(0,180))})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)})
  return p
 }
 const a=await tab(),p=await tab(),d=await tab()
 stage='admin login'
 await login(a,admin,password,'/admin')
 await act(a,/Hospitals/)
 stage='hospital create and edit'
 await a.getByLabel('Hospital name').fill('Test Clinic')
 await a.getByLabel('City').fill('Chennai')
 await act(a,'Add hospital')
 await show(a,'Test Clinic')
 await act(a,'Edit')
 await a.getByLabel('Hospital name').fill('Demo Clinic')
 await act(a,'Save hospital')
 await show(a,'Demo Clinic')
 stage='doctor create'
 await a.locator('.admin-tab').filter({hasText:'Doctors'}).click()
 for(const [key,value] of Object.entries({'Dr. Kumar':'Devika','Cardiology':'Cardiology','10':'8','Mon, Tue, Wed':'Mon,Tue,Wed,Thu,Fri,Sat,Sun','09:00, 09:30':times.join(', '),'doctor@hospital.com':doctor,'Min 6 characters':password})){
  await a.getByPlaceholder(key,{exact:true}).fill(value)
 }
 await a.locator('select').first().selectOption({label:'Demo Clinic - Chennai'})
 await act(a,/Add Doctor/)
 await a.getByText(/Dr\. Devika/).first().waitFor()
 const adminToken=await auth(a)
 const list=await call('admin/doctors',null,adminToken)
 const id=list[0].id
 assert.equal(list[0].email,doctor)
 assert.ok(!('password' in list[0]))
 stage='doctor edit and cancel'
 await act(a,/Edit/)
 await act(a,'Cancel')
 await act(a,/Edit/)
 await a.locator('input[value="Devika"]').fill('Devi')
 await act(a,/Save Changes/)
 await a.getByText(/Dr\. Devi$/).first().waitFor()
 console.log('Admin login, hospital creation/edit, doctor add, edit cancellation and save passed')

 stage='register, resend and verify email'
 await at(p,'/register')
 for(const [key,value] of Object.entries(reg(names[1],patient))){
  await p.locator('[name='+key+']').fill(String(value))
 }
 await act(p,'Create Account')
 await p.locator('#code').waitFor()
 assert.equal(await auth(p),null)
 const originalCode=code()
 rejectOnce=503
 await call('auth/resend-otp',{email:patient},null,'POST',400)
 assert.equal((await local.collection('patients').findOne({email:patient})).verificationOtp,originalCode)
 await act(p,'Resend code')
 await show(p,'A new verification code has been sent.')
 await p.locator('#code').fill(code())
 await act(p,'Verify email')
 await p.waitForURL(url+'/doctors')
 await act(p,/Logout/)
 stage='password reset delivery failure'
 rejectOnce=503
 await call('auth/forgot-password',{email:patient},null,'POST',400)
 assert.equal(await local.collection('password_reset_otps').countDocuments({email:patient}),0)
 stage='password reset and patient login'
 await at(p,'/login')
 await act(p,'Forgot Password?')
 await p.getByPlaceholder('Enter your email address').fill(patient)
 await act(p,'Send OTP')
 const otp=p.getByPlaceholder('Enter 6-digit OTP')
 await otp.waitFor()
 await otp.fill(code())
 await act(p,'Continue to reset')
 await p.getByPlaceholder('Minimum 6 characters').fill(newPassword)
 await p.getByPlaceholder('Re-enter new password').fill(newPassword)
 await act(p,'Reset Password')
 await p.getByText(/Password reset successful/).waitFor()
 await login(p,patient,newPassword,'/')
 const pt=await auth(p)
 await call('admin/patients',null,pt,'GET',403)
 const patients=await call('admin/patients',null,adminToken)
 assert.ok(patients.some(x=>x.email===patient))
 assert.ok(patients.every(x=>!('password' in x)&&!('verificationOtp' in x)&&!('otpExpiry' in x)))
 await act(a,/Patients/)
 await show(a,patient)
 console.log('Patient registration, resend, verification, password reset, persistent login and admin patient list passed')
 stage='search and visit booking'
 assert.equal((await call('doctors/search?keyword=Devi'))[0].id,id)
 const search=await call('search?q=Devi')
 assert.equal(search[0].hospitalName,'Demo Clinic')
 assert.ok(!('email' in search[0])&&!('password' in search[0]))
 assert.ok((await call('search/suggestions?q=Devi')).some(x=>x.id===id))
 async function book(){
  await at(p,'/doctors/'+id)
  await act(p,/Book Appointment/)
  const data=booking(id,times[0])
  for(const key of ['patientAge','patientPhone','healthIssue','appointmentDate']){
   await p.locator('[name='+key+']').fill(String(data[key]))
  }
  await p.locator('.slot-btn').first().click()
  await act(p,'Confirm Booking')
  const number=Number(await p.locator('.token-number').textContent())
  await act(p,'View My Appointments')
  await p.waitForURL(url+'/my-appointments')
  await p.locator('.badge-pending').first().waitFor()
  assert.match(messages.at(-1).subject,/Appointment Pending/)
  return number
 }
 assert.equal(await book(),39)
 stage='patient cancellation and same-slot rebooking'
 await act(p,/^Cancel$/)
 await p.locator('.badge-cancelled').waitFor()
 assert.match(messages.at(-1).subject,/Appointment Cancelled/)
 assert.equal(await book(),40)
 let visits=await call('appointments/my',null,pt)
 assert.equal(visits.length,2)
 assert.ok(visits.every(v=>v.appointmentTime===times[0]&&v.doctorName==='Devi'&&v.hospitalName==='Demo Clinic'))
 console.log('Patient booking, daily queue numbers, cancellation and same-slot rebooking passed')
 stage='admin confirmation'
 await a.locator('.admin-tab').filter({hasText:'Appointments'}).click()
 await act(a,/^Confirm$/)
 await show(a,'CONFIRMED')
 assert.match(messages.at(-1).subject,/Appointment Confirmed/)
 stage='doctor login and completion'
 await login(d,doctor,password,'/doctor/dashboard')
 const dt=await auth(d)
 await call('admin/dashboard',null,dt,'GET',403)
 const seen=d.waitForResponse(res=>res.url().endsWith('/seen')&&res.request().method()==='PUT')
 await d.getByText('CONFIRMED',{exact:true}).first().click()
 assert.equal((await seen).status(),200)
 await act(d,/Mark Completed/)
 await show(d,'COMPLETED')
 visits=await call('appointments/doctor/my',null,dt)
 assert.equal(visits.find(x=>x.status==='COMPLETED').isNewForDoctor,false)
 await act(d,'Log out')
 await d.waitForURL(url+'/login')
 assert.equal(await auth(d),null)
 await p.reload()
 await p.locator('.badge-completed').waitFor()
 assert.match(messages.at(-1).subject,/Appointment Completed/)
 console.log('Admin confirmation, doctor login, mark seen, completion, logout and patient status passed')
 stage='booking date validation and concurrent requests'
 for(const data of [{...booking(id,times[0]),appointmentDate:'2020-01-01'},booking(id,'22:22'),booking(id,times[0])]){
  await call('appointments',data,pt,'POST',400)
 }
 const submit=time=>fetch(api+'/api/appointments',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+pt},body:JSON.stringify(booking(id,time))})
 const attempts=await Promise.all([times[1],...times.slice(1)].map(submit))
 assert.equal(attempts.filter(r=>r.status===400).length,1)
 const wins=await Promise.all(attempts.filter(r=>r.status===200).map(r=>r.json()))
 assert.equal(wins.length,times.length-1)
 assert.equal(new Set(wins.map(v=>v.tokenNumber)).size,wins.length)
 assert.ok(wins.every(x=>x.tokenNumber>40))
 const available=await call('doctors/'+id+'/available-slots?date='+tomorrow)
 assert.deepEqual(available,[])
 console.log('Invalid dates, invalid slots, simultaneous bookings, duplicate prevention, availability and distinct queue numbers passed')
 stage='admin cancellation and removal'
 await a.reload()
 await a.locator('.admin-tab').filter({hasText:'Appointments'}).click()
 const row=a.locator('tr').filter({hasText:'#'+wins[0].tokenNumber})
 await row.getByRole('button',{name:'❌'}).click()
 await row.getByText('CANCELLED').waitFor()
 await row.getByRole('button',{name:'🗑️'}).click()
 await row.waitFor({state:'detached'})
 assert.ok(!(await call('appointments/my',null,pt)).some(x=>x.id===wins[0].id))
 assert.deepEqual(await call('doctors/'+id+'/available-slots?date='+tomorrow),[wins[0].appointmentTime])
 stage='admin directory deletion and consistency'
 await call('admin/doctors/'+id,null,adminToken,'DELETE',400)
 await call('hospitals/'+list[0].hospitalId,null,adminToken,'DELETE',400)
 await act(a,/Hospitals/)
 await a.getByLabel('Hospital name').fill('Temporary Clinic')
 await a.getByLabel('City').fill('Chennai')
 await act(a,'Add hospital')
 const clinicRow=a.locator('tr').filter({hasText:'Temporary Clinic'})
 await clinicRow.getByRole('button',{name:'Delete'}).click()
 await clinicRow.waitFor({state:'detached'})
 assert.equal((await call('hospitals')).length,1)
 const extra=await call('admin/doctors',{name:'Temporary',specialization:'General',experience:1,availableDays:['Monday'],availableTimeSlots:['12:30']},adminToken)
 await a.locator('.admin-tab').filter({hasText:'Doctors'}).click()
 const doctorRow=a.locator('tr').filter({hasText:'Temporary'})
 await doctorRow.getByRole('button',{name:/Delete/}).click()
 await doctorRow.waitFor({state:'detached'})
 assert.ok(!(await call('admin/doctors',null,adminToken)).some(x=>x.id===extra.id))
 const stats=await call('admin/dashboard',null,adminToken)
 assert.equal(stats.totalDoctors,1)
 assert.equal(stats.totalHospitals,1)
 for (const state of ['pending','confirmed','completed']){
  assert.equal(stats[state+'Appointments'],await bookings.countDocuments({status:state.toUpperCase()}))
 }
 assert.equal(stats.totalAppointments,(await bookings.countDocuments()))
 assert.ok(messages.some(m=>m.to.value.some(v=>v.address===doctor)))
 stage='appointment retained when notification is unavailable'
 const delivered=messages.length
 rejectOnce=503
 const savedVisit=await call('appointments',booking(id,wins[0].appointmentTime),pt)
 assert.equal(messages.length,delivered)
 assert.ok((await call('appointments/my',null,pt)).some(v=>v.id===savedVisit.id&&v.status==='PENDING'))
 console.log('Resend retention, password reset rollback and appointment notification failure handling passed')
 await act(a,'Logout')
 await at(a,'/admin')
 await a.waitForURL(url+'/login')
 assert.equal(await auth(a),null)
 console.log('Directory deletion, linked record protection, dashboard totals, doctor notification and admin logout passed')
 assert.equal(refreshes,3,'Expected cached OAuth token across browser journeys and parallel bookings')
 assert.ok(!log.includes('provider-private-detail')&&!log.includes(env.GMAIL_REFRESH_TOKEN))
 assert.ok(messages.some(m=>m.html.includes(url)))
 console.log('Gmail API contract, token cache and single 401 recovery passed. Delivered '+messages.length+' local emails.')
 assert.deepEqual(errors,[])
 console.log('Admin cancel, delete and released availability passed. All role workflows passed.')
} catch(e){
 console.error('Stage:',stage)
 for(const ctx of browser?.contexts()||[])for(const page of ctx.pages()){
  console.error(page.url(),(await page.locator('body').innerText().catch(()=>'')).slice(-350))
 }
 throw e
} finally {
 await browser?.close()
 if(java?.pid&&java.exitCode===null){const stopped=once(java,'exit');java.kill();await stopped}
 inbox.close()
 inbox.closeAllConnections()
 await client?.close()
 await db?.stop()
}
