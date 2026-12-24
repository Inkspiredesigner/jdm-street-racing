# gera os loops do RB26: python3 tools/audio.py gravacao.opus  (requer ffmpeg e numpy)
import sys,subprocess,wave,json,numpy as np
SR=32000;OUT='public/audio/r34/'
x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',sys.argv[1],'-ac','1','-ar',str(SR),'-f','s16le','-'],capture_output=True,check=True).stdout,np.int16)/32768
def save(n,s):
    with wave.open(OUT+n,'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(s,-1,1)*32767).astype(np.int16).tobytes())
norm=lambda s:s*min(.18/np.sqrt(np.mean(s**2)),.98/np.abs(s).max())
man={'loops':[]}
# (nome, início s, fim s, rpm estimado = frequência de explosão x 20)
for n,a,b,rpm in [('idle',149,157,930),('low',278,286,1570),('mid',318,326,2500),('high',120.2,123.2,4000),('top',245.2,247.8,6650)]:
    s=x[int(a*SR):int(b*SR)];f=int(.3*SR);t=np.linspace(0,np.pi/2,f)
    o=s[:-f].copy();o[:f]=s[:f]*np.sin(t)+s[-f:]*np.cos(t)  # fim emendado no começo
    o=norm(o);save(n+'.wav',o);man['loops'].append({'file':n+'.wav','rpm':rpm})
    print(n,len(o)/SR,'salto na emenda',round(float(abs(o[0]-o[-1])),4),'salto típico',round(float(np.percentile(abs(np.diff(o)),99)),4))
s=x[int(123.5*SR):int(125.6*SR)];f=int(.08*SR);e=np.ones(len(s));e[:f]=np.linspace(0,1,f);e[-f*5:]=np.linspace(1,0,f*5)
save('lift.wav',norm(s)*e);man['lift']='lift.wav'
json.dump(man,open(OUT+'manifest.json','w'))
