#!/usr/bin/env python3
"""Research-only synthetic fixture. No ATLAS or network data. Requires Chromium, Playwright, FFmpeg/ffprobe."""
import base64, hashlib, http.server, json, os, pathlib, struct, subprocess, threading, time
from playwright.sync_api import sync_playwright
D=pathlib.Path(__file__).resolve().parent
W,H,FPS,N=1280,720,30,300
HTML='''<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#151d24}canvas{display:block}</style><canvas width="1280" height="720"></canvas><script>
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d');
window.render=(i)=>{if(!Number.isInteger(i)||i<0||i>=300)throw Error('frame range');const t=i/30,s=i<150?0:1;
 c.fillStyle='#17252b';c.fillRect(0,0,1280,720);c.save();c.translate(640,350);const z=1+0.15*Math.sin(t*Math.PI/10);c.scale(z,z);c.translate(-640,-350);
 c.fillStyle='#40555a';c.beginPath();c.moveTo(210,160);c.lineTo(650,100);c.lineTo(1010,240);c.lineTo(900,470);c.lineTo(480,530);c.lineTo(200,370);c.closePath();c.fill();
 c.strokeStyle='#a5c7b8';c.lineWidth=5;c.beginPath();c.moveTo(330,330);c.lineTo(330+Math.min(t/5,1)*550,330-90*Math.min(t/5,1));c.stroke();c.fillStyle='#e9c987';c.beginPath();c.arc(s?880:330,s?240:330,16,0,Math.PI*2);c.fill();c.restore();
 c.fillStyle='#f4ede0';c.font='36px sans-serif';c.fillText('연구용 합성 장면 — 역사 자료 아님',60,75);c.fillStyle='#10191e';c.fillRect(0,570,1280,150);c.fillStyle='#f4ede0';c.font='30px sans-serif';c.fillText(s?'장면 B · 두 번째 시점':'장면 A · 첫 번째 시점',60,630);c.font='22px monospace';c.fillText('Frame '+i+' / 300',60,680);return i;};render(0);
</script>'''
class Handler(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(HTML.encode())
 def log_message(self,*a):pass

def probe(path):
 return json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_entries','stream=codec_name,width,height,nb_read_frames,r_frame_rate:format=duration,size','-of','json',str(path)]))

def main():
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 result={'fixture':'synthetic abstract geometry, not historical data','width':W,'height':H,'fps':FPS,'frames':N,'browser':subprocess.check_output(['/usr/bin/chromium','--version'],text=True).strip(),'ffmpeg':subprocess.check_output(['ffmpeg','-version'],text=True).splitlines()[0]}
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage']);page=b.new_page(viewport={'width':W,'height':H},device_scale_factor=1)
   try:page.goto('http://127.0.0.1:%d/'%server.server_port,timeout=5000);result['origin']='loopback HTTP'
   except Exception as e:result['navigation_error']=str(e);page.set_content(HTML);result['origin']='set_content; no secure context guarantee'
   page.evaluate('document.fonts.ready');result['capabilities']=page.evaluate('''async()=>({secure:isSecureContext,webcodecs:typeof VideoEncoder,webgl2:!!document.createElement('canvas').getContext('webgl2'),codecs:typeof VideoEncoder==='undefined'?[]:await Promise.all(['avc1.42001f','vp8','vp09.00.10.08'].map(async codec=>{try{return [codec,(await VideoEncoder.isConfigSupported({codec,width:1280,height:720,bitrate:3000000,framerate:30})).supported]}catch(e){return [codec,String(e)]}}))})''')
   indices=[0,149,150,299,150,0,299,149];hs={};same=True
   for i in indices:
    page.evaluate('(i)=>render(i)',i);h=hashlib.sha256(page.locator('canvas').screenshot()).hexdigest();same &= hs.get(i,h)==h;hs[i]=h
   result['seek']={'order':indices,'same_png_sha256':bool(same),'distinct_frames':len(set(hs.values())),'hashes':hs}
   # Local browser frame extraction + FFmpeg. PNG transfer included; no real map tiles.
   f=D/'capture.mp4';start=time.perf_counter();proc=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',str(FPS),'-vcodec','png','-i','-','-an','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-threads','2',str(f)],stdin=subprocess.PIPE,stderr=subprocess.PIPE)
   for i in range(N):
    page.evaluate('(i)=>render(i)',i);proc.stdin.write(page.screenshot(type='png',animations='disabled'))
   proc.stdin.close();err=proc.stderr.read();rc=proc.wait();assert rc==0,err
   result['headless_capture']={'seconds':round(time.perf_counter()-start,3),'probe':probe(f)}
   # Direct WebCodecs VP8 encoding capability test, using standard IVF as research transport, then mux with FFmpeg.
   if ['vp8',True] in result['capabilities']['codecs']:
    start=time.perf_counter();chunks=page.evaluate('''async()=>{let output=[],errors=[];let e=new VideoEncoder({output:(v)=>{let bytes=new Uint8Array(v.byteLength);v.copyTo(bytes);let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));output.push({data:btoa(str),timestamp:v.timestamp,type:v.type})},error:e=>errors.push(String(e))});e.configure({codec:'vp8',width:1280,height:720,framerate:30,bitrate:3000000});for(let i=0;i<300;i++){render(i);let frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/30),duration:Math.round((i+1)*1e6/30)-Math.round(i*1e6/30)});e.encode(frame,{keyFrame:i%60===0});frame.close();if(e.encodeQueueSize>6)await e.flush();}await e.flush();e.close();if(errors.length)throw Error(errors.join(';'));return output}''');enc=time.perf_counter()-start
    ivf=D/'direct.ivf';with_open=ivf.open('wb')
    with with_open as o:
     o.write(struct.pack('<4sHH4sHHIIII',b'DKIF',0,32,b'VP80',W,H,FPS,1,len(chunks),0))
     for chunk in chunks:
      data=base64.b64decode(chunk['data']);o.write(struct.pack('<IQ',len(data),round(chunk['timestamp']*FPS/1e6)));o.write(data)
    out=D/'direct.webm';subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(ivf),'-c','copy',str(out)],check=True);result['webcodecs']={'encode_and_transfer_seconds':round(enc,3),'total_with_local_mux_seconds':round(time.perf_counter()-start,3),'chunks':len(chunks),'probe':probe(out),'limitation':'VP8 browser encode, Python IVF transport, FFmpeg WebM mux; not Mediabunny or browser-only MP4.'}
   else:result['webcodecs']={'status':'NOT RUN: VP8 unsupported or no secure context'}
   b.close()
 finally:server.shutdown();server.server_close();(D/'results.json').write_text(json.dumps(result,indent=2,ensure_ascii=False));print(json.dumps(result,indent=2,ensure_ascii=False))
if __name__=='__main__':main()
