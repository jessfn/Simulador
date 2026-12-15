#!/usr/bin/env python3
"""Mezcla voces + efectos + música con ducking (la música baja cuando hay voz) -> build/ep01_mix.wav ; uso: mix.py episodes/ep01"""
import json, os, subprocess, sys
import numpy as np
ep_dir = sys.argv[1].rstrip('/'); ep = os.path.basename(ep_dir); SR = 44100
tl = json.load(open(f'{ep_dir}/timeline.json')); A = f'build/audio/{ep}'
N = int(tl['duration'] * SR)
def load(path):
    raw = subprocess.run(['ffmpeg','-loglevel','error','-i',path,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)
def put(buf, x, t, g=1.0, fi=0.0, fo=None, length=None):
    if length: x = x[:int(length*SR)]
    x = x * g; n = len(x)
    if fi: k = min(n, int(fi*SR)); x[:k] *= np.linspace(0,1,k)[:,None]
    if fo:  # fo=(t_abs_start, t_abs_end)
        a=int((fo[0]-t)*SR); b=int((fo[1]-t)*SR)
        if a<n: x[max(a,0):b] *= np.linspace(1,0,max(b-max(a,0),1))[:,None][:n-max(a,0)]; x[b:] = 0
    s = int(t*SR); e = min(N, s+n)
    if s < N: buf[s:e] += x[:e-s]
voice = np.zeros((N,2),np.float32); sfx = np.zeros((N,2),np.float32); mus = np.zeros((N,2),np.float32)
def norm(x, tgt=.13):
    v = x[np.abs(x).max(1) > .02]; r = np.sqrt((v**2).mean()) if len(v) else 1; return x * min(tgt / max(r, 1e-6), 3.0)
for vid, t in tl['voice'].items(): put(voice, norm(load(f'{A}/{vid}.wav')), t, 1.0)
for c in tl['sfx']:
    x = load(f'{A}/{c["id"]}.mp3'); put(sfx, x, c['t'], c['g'], fi=.02, length=c.get('len'), fo=None)
    if c.get('len'): 
        s=int((c['t']+c['len']-.15)*SR); e=min(N,int((c['t']+c['len'])*SR)); sfx[s:e]*=np.linspace(1,0,e-s)[:,None]
for c in tl['music']: put(mus, load(f'{A}/{c["id"]}.mp3'), c['t'], c['g'], fi=c.get('fadeIn',0), fo=c.get('fadeOut'))
# ducking: envolvente de voz suavizada
env = np.abs(voice).max(1); w = int(.05*SR); env = np.convolve(env, np.ones(w)/w, 'same'); on = (env > .02).astype(np.float32)
k = int(.35*SR); on = np.convolve(on, np.hanning(k)/np.hanning(k).sum(), 'same'); duck = 1 - .78*np.clip(on*1.5, 0, 1)
mus *= duck[:,None]; sfx *= (1 - .25*np.clip(on*1.5,0,1))[:,None]
mix = voice*1.35 + sfx*0.9 + mus*0.85
mix = np.tanh(mix*1.1)/np.tanh(1.1)  # limitador suave
mix = mix / max(1e-6, np.abs(mix).max()) * .92
fade = np.ones(N); fade[-int(.6*SR):] = np.linspace(1,0,int(.6*SR)); mix *= fade[:,None]
out = f'build/{ep}_mix.wav'; subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-',out],input=mix.astype(np.float32).tobytes(),check=True); print('ok',out)
