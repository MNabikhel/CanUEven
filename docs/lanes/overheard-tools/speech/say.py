# say.py in.json outdir : speaks every item once, writes <id>.clean.wav and <id>.room.wav (16 kHz mono)
import sys, json, os, wave, hashlib, random
import numpy as np
from scipy.signal import resample_poly, fftconvolve, butter, sosfilt
from piper_tts import PiperVoice, SynthesisConfig
import onnxruntime as ort
S=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EN=['en_US-ljspeech-medium','en_GB-cori-medium','en_US-joe-medium']; ZH=['zh_CN-chaowen-medium']
voices={}
def voice(n):
    if n not in voices: voices[n]=PiperVoice.load(f'{S}/voices/{n}/{n}.onnx', download_dir=f'{S}/voices/g2pw')
    return voices[n]
def speak(text,n,speed=1.0):
    v=voice(n); out=[]
    for c in v.synthesize(text, syn_config=SynthesisConfig(length_scale=speed)):
        out.append(c.audio_float_array); rate=c.sample_rate; out.append(np.zeros(int(rate*0.15),np.float32))
    a=np.concatenate(out); return resample_poly(a,320,441) if rate==22050 else resample_poly(a,16000,rate)
def rms(a): return float(np.sqrt(np.mean(a**2))+1e-9)
def active(a):   # level of the speech itself, without its pauses
    f=a[:len(a)//480*480].reshape(-1,480); r=np.sqrt((f**2).mean(1)); return float(np.sqrt((r[r>r.max()*0.1]**2).mean()))
def babble(rng):
    # six other voices saying made-up things at once, plus the hum of a room
    lines=['The train was late again so I walked the last part along the river.','We had soup and bread and then a very long talk about the garden.',
      'Nobody knows where the blue folder went after the summer.','He painted the kitchen twice and still does not like the colour.',
      'Take the second street on the left and then ask at the bakery.','My sister plays the cello in a small group on Thursdays.']
    p=f'{S}/wav/babble.npy'
    if not os.path.exists(p):
        tracks=[np.concatenate([speak(l,EN[(i+j)%3],0.95+0.05*(i%3)) for j,l in enumerate(lines[i:]+lines[:i])]) for i in range(6)]
        n=min(map(len,tracks)); np.save(p,sum(t[:n]/rms(t) for t in tracks))
    return np.load(p)
def room(a,seed):
    rng=np.random.default_rng(seed)
    t60=rng.uniform(0.35,0.6); n=int(16000*t60); t=np.arange(n)/16000
    tail=rng.normal(size=n)*10**(-3*t/t60); tail=sosfilt(butter(2,[150,5000],'band',fs=16000,output='sos'),tail)
    tail[:int(0.008*16000)]=0; tail/=np.sqrt((tail**2).sum())
    ir=tail; ir[0]=10**(rng.uniform(3,7)/20)          # the direct sound 3 to 7 dB over the echo: 1.5 to 3 metres away in a meeting room
    wet=fftconvolve(a,ir); wet=sosfilt(butter(1,5500,'low',fs=16000,output='sos'),wet)
    b=babble(rng); at=rng.integers(0,len(b)); b=np.resize(np.roll(b,-at),len(wet))
    b=fftconvolve(b,tail)[:len(wet)]
    hum=np.cumsum(rng.normal(size=len(wet))); hum=sosfilt(butter(2,60,'high',fs=16000,output='sos'),hum)
    noise=b/rms(b)+0.5*hum/rms(hum)
    snr=rng.uniform(5,10); noise*=active(wet)/rms(noise)/10**(snr/20)
    m=wet+noise; return m/np.abs(m).max()*0.35, snr
def save(p,a):
    a=np.concatenate([np.zeros(4800),a,np.zeros(4800)]) if p.endswith('clean.wav') else a
    with wave.open(p,'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes((np.clip(a,-1,1)*32767).astype('<i2').tobytes())
def main():
    src,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); babble(None)
    items=json.load(open(src))['asked']; log={}
    for it in items:
        zh=it['lang'].startswith('zh'); seed=int(hashlib.sha256(it['id'].encode()).hexdigest()[:8],16)
        n=(ZH if zh else EN)[seed%(1 if zh else 3)]
        text=('' if zh else ' ').join(x.strip() for x in (it.get('before',''),it['q'],it.get('after','')) if x and x.strip())
        a=speak(text,n,[0.9,1.0,1.05][seed//7%3]); a=a/np.abs(a).max()*0.6
        save(f"{out}/{it['id']}.clean.wav",a); r,snr=room(np.concatenate([np.zeros(4800),a,np.zeros(3200)]),seed); save(f"{out}/{it['id']}.room.wav",r)
        log[it['id']]={'voice':n,'seconds':round(len(a)/16000,1),'snr':round(snr,1)}
    json.dump(log,open(f'{out}/log.json','w'),indent=1); print(len(items),'spoken, longest',max(v['seconds'] for v in log.values()),'s')
main()
