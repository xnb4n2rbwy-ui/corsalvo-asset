import json,subprocess,sys
def tts(voice,text,model,out,settings=None):
    body={'text':text,'model_id':model,'language_code':'it'}
    if settings: body['voice_settings']=settings
    open('req.json','w').write(json.dumps(body,ensure_ascii=False))
    r=subprocess.run(['curl','-s','-o',out,'-w','%{http_code}','-X','POST',f'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128','-H','Content-Type: application/json','--data-binary','@req.json'],capture_output=True,text=True)
    return r.stdout
if __name__=='__main__':
    jobs=json.load(open(sys.argv[1]))
    for j in jobs: print(j['out'], tts(j['voice'],j['text'],j['model'],j['out']))
