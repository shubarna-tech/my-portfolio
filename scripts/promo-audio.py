"""Synthesize local narration, score and time the English captions to the recorded lines.
PIPER_MODEL points to en_US-ryan-medium.onnx. Requires numpy, piper-tts and FFmpeg.
"""
import os, wave, subprocess, re
from pathlib import Path
import numpy as np
from piper import PiperVoice

folder=Path("build")
folder.mkdir(exist_ok=True)
voice=PiperVoice.load(os.environ["PIPER_MODEL"])
rate=44100
score=np.zeros(rate*38)
rng=np.random.default_rng(52)
def add(start,sig):
    i=round(start*rate)
    score[i:i+len(sig)]+=sig[:len(score)-i]

def note(start,midi,duration,amp,attack=.02,click=False):
    t=np.arange(round(duration*rate))/rate
    f=440*2**((midi-69)/12)
    phase=2*np.pi*f*t
    sound=np.sin(phase)+.2*np.sin(phase*2.002)+.075*np.sin(phase*3.01)
    if click:
        sound+=rng.normal(size=len(t))*.43
    add(start,sound*np.minimum(t/attack,1)*np.exp(-4.5*t/duration)*amp*np.minimum((duration-t)*35,1))

for s in [.32,1.56,35.16]:
    note(s,81,1.4,.049,.004)
    note(s+.08,76,1.2,.036,.003)
for i,n in enumerate([38,35,31,33,35,31,38]):
    s=i*5+1.6
    note(s,n,6,.083,.44)
    note(s,n+19,5.3,.041,.8)
    note(s,n+26,4,.023,.63)
    for j in range(8):
        note(s+j*.625,n+12,.39,.041,.018)
for s in [3.35,4.32,6.3,7.54,10.4,11.7,13.2,15.46,16.85,18.4,20,21.65,23.5,25.4,27.55,29.36,31.52,33.04]:
    note(s,64,.064,.096,.001,True)
    note(s+.021,42,.22,.091,.003,True)
for s in [4.95,9.96,15.92,22.95,28.96,34.98]:
    t=np.arange(round(.72*rate))/rate
    add(s-.56,.065*np.sin(np.pi*t/.72)**3*np.sin(2*np.pi*(45*t+92*t*t)))
for n in [38,57,62,64,66]: note(35,n,3,.042,.19)
lines=re.findall(r'\| \d+–\d+ \| “([^”]+)”',Path("PROMO-VIDEO-BRIEF.md").read_text(encoding="utf8"))
assert len(lines)==6
def stamp(t):
    return f"00:00:{t:06.3f}"
captions=["WEBVTT\n"]
for start,end,line in zip([0,5,10,16,23,29],[5,10,16,23,29,35],lines):
    spoken=line.replace(" ID."," I D.").replace("retry","ree-try")
    path=folder/f"voice-{start}.wav"
    with wave.open(str(path),"wb") as wav:
        voice.synthesize_wav(spoken,wav)
    with wave.open(str(path),"rb") as wav:
        raw=wav.getnframes()/wav.getframerate()
    speed=max(.85,raw/(end-start-.53))
    data=subprocess.check_output([os.getenv("FFMPEG","ffmpeg"),"-loglevel","error","-i",str(path),"-af",f"highpass=f=75,atempo={speed}","-ar",str(rate),"-f","f32le","-"])
    sig=np.frombuffer(data,dtype="<f4")
    sig=sig*(.78/np.max(np.abs(sig)))
    add(start+.24,sig)
    print(line,round(raw,2),round(speed,3),round(len(sig)/rate,2),flush=True)
    if len(sig)/rate>end-start-.22: raise ValueError("Line exceeds shot")
    words=line.split()
    cut={0:4,5:3,10:7,16:6,23:8,29:8}[start]
    parts=[' '.join(words[:cut]),' '.join(words[cut:])]
    captions.append(stamp(start+.16)+" --> "+stamp(end-.1)+"\n"+"\n".join(parts)+"\n")
score*=np.minimum(1,np.arange(len(score))[::-1]/rate)
with wave.open(str(folder/"workflow.wav"),"wb") as wav:
    wav.setparams((1,2,rate,0,"NONE","not compressed"))
    wav.writeframes((np.clip(score,-1,1)*32767).astype("<i2").tobytes())
(folder/"workflow.vtt").write_text("\n".join(captions),encoding="utf8")

