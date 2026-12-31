from PIL import Image, ImageDraw, ImageFont, ImageFilter
from pathlib import Path
import math
S=1024
out=Path("assets/fotbal-plus-2-icon.png")
out.parent.mkdir(parents=True,exist_ok=True)
img=Image.new("RGB",(S,S))
pix=img.load()
for y in range(S):
 for x in range(S):
  d=math.sqrt((x-510)**2+(y-420)**2)/760
  glow=max(0.0,1.0-d); vignette=max(0.55,1.0-0.32*(d**1.5))
  pix[x,y]=(int((5+10*glow)*vignette),int((15+35*glow)*vignette),int((34+68*glow)*vignette))
img=img.convert("RGBA")
shadow=Image.new("RGBA",(S,S),(0,0,0,0));sd=ImageDraw.Draw(shadow);sd.ellipse((250,650,790,790),fill=(0,0,0,150));img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(34)))
ball=Image.new("RGBA",(S,S),(0,0,0,0));bd=ImageDraw.Draw(ball)
for r in range(250,0,-1):
 t=r/250;bd.ellipse((512-r,392-r,512+r,392+r),fill=(int(15+35*(1-t)),int(130+100*(1-t)),int(160+85*(1-t)),255))
shade=Image.new("RGBA",(S,S),(0,0,0,0));ImageDraw.Draw(shade).ellipse((430,160,770,650),fill=(0,0,0,95));ball.alpha_composite(shade.filter(ImageFilter.GaussianBlur(35)))
bd=ImageDraw.Draw(ball)
bd.polygon([(512,300),(565,338),(545,402),(479,402),(459,338)],fill=(7,24,46,245),outline=(115,235,230,255),width=7)
bd.polygon([(512,300),(459,338),(390,322),(372,255),(426,213)],fill=(8,33,58,230),outline=(115,235,230,220),width=6)
bd.polygon([(565,338),(635,322),(652,255),(598,213),(512,300)],fill=(8,33,58,230),outline=(115,235,230,220),width=6)
bd.polygon([(479,402),(545,402),(581,474),(512,520),(443,474)],fill=(8,33,58,230),outline=(115,235,230,220),width=6)
bd.polygon([(372,255),(390,322),(340,390),(300,348),(315,260)],fill=(8,33,58,210),outline=(115,235,230,190),width=5)
bd.arc((275,155,745,625),200,330,fill=(220,255,255,210),width=13)
shine=Image.new("RGBA",(S,S),(0,0,0,0));ImageDraw.Draw(shine).ellipse((335,175,500,285),fill=(255,255,255,115));ball.alpha_composite(shine.filter(ImageFilter.GaussianBlur(30)))
img.alpha_composite(ball)
draw=ImageDraw.Draw(img);font_path="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";font=ImageFont.truetype(font_path,300);txt="2";box=draw.textbbox((0,0),txt,font=font,stroke_width=2);tw,th=box[2]-box[0],box[3]-box[1];x=(S-tw)//2-box[0];y=640-box[1]
draw.text((x+15,y+18),txt,font=font,fill=(0,0,0,230),stroke_width=22,stroke_fill=(0,35,65,255))
draw.text((x,y),txt,font=font,fill=(230,255,250,255),stroke_width=12,stroke_fill=(49,226,194,255))
small=ImageFont.truetype(font_path,48);label="FOTBAL PLUS";lb=draw.textbbox((0,0),label,font=small);draw.text(((S-(lb[2]-lb[0]))//2,930),label,font=small,fill=(185,228,245,245))
img.convert("RGB").save(out,quality=95)
print(f"Created {out} ({S}x{S})")
