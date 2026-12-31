import {n} from './labkit.mjs?v=6c2d9b324fe704'
import {plate,labels,colors,axes,axisRange,trace,mark,mid,end,seg,box,glyph,ink,white,muted,light,wash,rule,dash,tip,short} from './clinical-art.mjs?v=6c2d9b324fe704'
import {readNote} from './figure-reading.mjs?v=6c2d9b324fe704'
import {attachNotes} from './analysis-plate.mjs?v=6c2d9b324fe704'
export const validationRefs=[
 ['Riley et al. · External validation, BMJ','https://www.bmj.com/content/384/bmj-2023-074820'],
 ['TRIPOD+AI · Prediction models','https://www.bmj.com/content/385/bmj-2023-078378'],
 ['Vickers et al. · Decision curves','https://pmc.ncbi.nlm.nih.gov/articles/PMC6777022/'],
 ['PROBAST+AI','https://www.probast.org/']
]
const prob=axisRange([],{fixed:[0,1],ticks:[0,.2,.4,.6,.8,1]})
const ci=x=>x?' ['+n(x[0])+', '+n(x[1])+']':''
const sig=x=>1/(1+Math.exp(-x))
const thin=values=>{
 if(values.length<=1600)return values
 const out=[];let was=-1
 for(let i=0;i<values.length;i++){
   const [x,y]=values[i],cell=Math.floor(x*660)+Math.floor(y*660)*1000
   if(cell!==was||i===values.length-1){if(i&&cell!==was&&out.at(-1)!==values[i-1])out.push(values[i-1]);out.push(values[i])}
   was=cell
 }
 return out
}
export function validationFigure(o,v={}){
 const t=labels(v),models=o.models,m=models[0],p=m.point,N=p.n,r=p.prevalence
 const cs=colors(v)
 if(!['mono','contrast'].includes(v.tone))for(const [i,key] of ['primary','secondary'].entries())if(/^#[\da-f]{6}$/i.test(v[key]||''))cs[i]=v[key]
 const scope=o.q.demo?t('内部留出示例','Internal holdout'):t('导入队列','Imported cohort')
 const title=t('固定模型验证','Frozen-model validation')+' · '+scope
 const simple=x=>n(x,3)
 const percent=x=>n(x*100,1)+'%'
 const label=m=>t(...m.label)
 const curve=(key,name,xname,yname,suffix,caption,proof)=>{
    const d=key==='dca',cal=key==='bins'
    const xx=d?axisRange([],{fixed:[o.from,o.to],ticks:Array.from({length:6},(_,i)=>o.from+(o.to-o.from)*i/5)}):prob
    const yy=d?axisRange([0,...models.flatMap(m=>m.point.dca.map(a=>a[1])),...p.dca.map(a=>a[2])],{zero:true,count:5,outer:.045}):prob
    return {w:494,h:350,name,note:suffix,caption,draw:w=>{
       const ax=axes({L:70,R:w-12,T:61,B:301,x:xx,y:yy,xname,yname,fx:d?x=>n(x,2):x=>n(x,1),grid:true,yzero:d})
       const {X,Y}=ax
       let a=ax.bg
       if(key==='roc'||cal)a+=seg(X(0),Y(0),X(1),Y(1),rule,1.28,'5 4')
       if(key==='pr')a+=seg(X(0),Y(r),X(1),Y(r),rule,1.28,'5 4')
       if(d){
          a+=trace(p.dca.map(([x,y,h])=>[X(x),Y(h)]),muted,1.4,'4 5')
          a+=seg(X(o.from),Y(0),X(o.to),Y(0),ink,1.1,'10 4')
          a+=seg(X(o.cut),ax.T,X(o.cut),ax.B,light,1.1,'2 3')
       }
       for(let i=models.length-1;i>=0;i--){
         const rec=models[i],q=rec.point,c=cs[i],vals=q[key]
         let pts=[]
         if(cal){
            if(q.slope!=null)pts=Array.from({length:101},(_,j)=>{
              const x=Math.max(1e-6,Math.min(1-1e-6,j/100))
              return [X(x),Y(sig(q.intercept+q.slope*Math.log(x/(1-x))))]
            })
         }else{
            const arr=d?vals:thin(vals)
            for(const [j,[x,y]] of arr.entries()){
              if(key==='pr'&&j)pts.push([X(arr[j-1][0]),Y(y)])
              pts.push([X(x),Y(y)])
            }
         }
         a+=trace(pts,c,i?1.95:2.4,dash(i))
         if(cal)for(const [x,y,count] of vals)a+=tip(rec.code+' · n = '+count+' · '+simple(x)+' → '+simple(y),mark(X(x),Y(y),c,i,2.6+Math.min(4,Math.sqrt(count/N)*7),white,1,.91))
         if(d)a+=mark(X(o.cut),Y(q.nb),c,i,4.1)
       }
       const xpos=i=>ax.L+i*(w-ax.L)/Math.max(3,models.length)
       const makeKey=(m,i)=>{
          const x=xpos(i),txt=m.code+'  '+simple(proof(m.point))
          return seg(x,42,x+16,42,cs[i],2.3,dash(i))+mark(x+8,42,cs[i],i,3,white,.4)+glyph(x+20,46,txt,12.7,'start',ink,500)
       }
       return a+ax.fg+models.map(makeKey).join('')
    }}
 }
 const roc=curve('roc',t('区分度','Discrimination'),t('1 − 特异度','1 − specificity'),t('敏感度','Sensitivity'),'AUROC',t('ROC 按预测概率降序构建，同分一起处理。虚线为随机参考。','ROC groups ties at each score threshold. The diagonal denotes chance.'),x=>x.auc)
 const pr=curve('pr',t('精确率与召回率','Precision and recall'),t('召回率','Recall'),t('精确率','Precision'),'AP',t('阶梯线按召回率增加量加权，虚线为事件比例。','Step curves use recall increments for AP. The dashed line marks prevalence.'),x=>x.ap)
 const cal=curve('bins',t('概率校准','Calibration'),t('平均预测概率','Mean predicted probability'),t('实际事件比例','Observed event fraction'),t('校准斜率','Slope'),t('点按等宽十分组汇总，大小反映样本数。曲线为可估计时的 Logistic 重校准拟合。','Symbols represent nonempty risk deciles of width 0.1 and scale with count. Lines show logistic calibration fits when estimable.'),x=>x.slope)
 const dca=curve('dca',t('决策曲线','Decision curves'),t('阈值概率','Threshold probability'),t('净获益','Net benefit'),'NB @ '+n(o.cut,2),t('标记为预设阈值，各模型与全部干预和均不干预策略比较。','Symbols mark the prespecified threshold. Grey and black lines denote treat-all and treat-none strategies.'),x=>x.nb)
 const info={name:t('模型与验证结果','Model estimates'),h:63+models.length*26,note:o.B?'95% CI · '+o.valid+' / '+o.B:t('点估计','Point estimates'),caption:t('按输入顺序列出固定模型。方括号为可估计的百分位区间。','Models follow input order. Brackets show percentile intervals where available.'),draw:w=>{
    const headings=[t('模型','Model'),'AUROC','AP','Brier',t('观察 / 预期','O/E'),t('校准截距','CITL')]
    const x=[7,238,432,622,817,925]
    let g=headings.map((a,j)=>glyph(x[j],45,a,13,'start',muted,600)).join('')+seg(0,52,w,52,rule,.9)
    models.forEach((rec,i)=>{
       const y=70+26*i
       g+=(i%2?box(0,y-17,w,25,wash):'')+mark(12,y-4,cs[i],i,4.3)+glyph(25,y,rec.code+'   '+short(label(rec),23),13.6,'start',ink,600)
       for(const [j,k] of ['auc','ap','brier','oe','citl'].entries()){
          const text=simple(rec.point[k])+(j<3?ci(rec.ci[k]):'')
          g+=glyph(x[j+1],y,text,13.3,'start',ink)
       }
    })
    return g+seg(0,54+26*models.length,w,54+26*models.length,light)
 }}
 const titleLine=scope+' · '+t('共 ','n = ')+N+t(' 行，事件 ',', events = ')+p.events+' ('+percent(r)+') · '+t('阈值 ','threshold ')+simple(o.cut)
 const note=(a,read,claim,bound)=>readNote('',a.caption,read,claim,bound)
 const base=t('按表中 M1 至 M'+models.length+' 的顺序呈现。','Displayed in model order M1–M'+models.length+'.')
 const n1=note(roc,t('横轴是假阳性率，纵轴是真阳性率。','Axes show the false-positive and true-positive rates.'),'M1 AUROC '+simple(p.auc)+ci(m.ci.auc)+t('。','.'),t('排序表现不能说明预测概率准确。','Ranking cannot establish calibration.'))
 const n2=note(pr,t('横轴为找回的阳性比例，纵轴为预测阳性中的真实阳性比例。','Precision is the positive fraction among predicted positives at each recall level.'),'M1 AP '+simple(p.ap)+ci(m.ci.ap)+t('，事件比例为 ',', with prevalence ')+percent(r)+t('。','.'),t('AP 受事件比例影响，跨队列比较要考虑病例构成。','Case mix and prevalence influence AP.'))
 const n3=note(cal,t('斜率以 1 为参考，固定斜率为 1 时的校准截距以 0 为参考。','Slope and calibration-in-the-large have reference values of one and zero.'),t('M1 斜率 ','M1 slope ')+simple(p.slope)+ci(m.ci.slope)+' · CITL '+simple(p.citl)+ci(m.ci.citl)+t('。','.'),t('分组只作描述。恒定分数或分离时不报告斜率。重校准拟合仅作诊断。','Bins are descriptive. Separation or constant predictions preclude slope estimation. Calibration fits are diagnostic only.'))
 const n4=note(dca,t('按阈值将误报折算为代价，零线对应均不干预。','Threshold odds weight false positives. Zero corresponds to treating none.'),t('在阈值 ','At ')+percent(o.cut)+t('，M1 净获益 ', ', M1 net benefit is ')+simple(p.nb)+ci(m.ci.nb)+t('，全部干预为 ', ', versus treat-all ')+simple(p.all)+t('。','.'),t('阈值区间要有独立的临床依据。该图不能证明干预效果。','Thresholds need independent justification. Net benefit is not an intervention effect.'))
 const n5=note(info,base,t('M1 的 Brier 分数为 ','M1 Brier score is ')+simple(p.brier)+ci(m.ci.brier)+t('。','.'),t('同一批标签用于评估。事后按结果选择模型会高估性能。','The same labels are reused across models. Choosing a model on these results can bias performance.'))
 const overall=readNote('',titleLine,base,t('参考模型 M1 的 AUROC 为 ','The reference model M1 has AUROC ')+simple(p.auc)+ci(m.ci.auc)+t('。','.'),
  t('固定模型未经重拟合，不能从本样本推断跨人群适用性。','Models were kept fixed. Generalisability beyond these data is unresolved.'))
 const warn=[o.q.demo?t('公开留出示例不代表外部验证。','This public internal holdout is not external validation.'):t('须另行核实验证样本与开发样本无重叠。','Verify independence from the development data separately.'),o.B?t('成对重抽样以'+(o.q.cluster?'指定分组':'行')+'为单位，重复 '+o.B+' 次，双类别有效 '+o.valid+' 次。','Paired bootstrap by '+(o.q.cluster?'sampling unit':'row')+', '+o.valid+' of '+o.B+' resamples had both classes.'):t('未估计置信区间。','No confidence intervals estimated.'),models.some(m=>m.point.edges)?t('校准拟合将概率限制在 [10⁻⁸, 1−10⁻⁸]。','Calibration fits clip probabilities to [10⁻⁸, 1−10⁻⁸].'):''].filter(Boolean).join(' ')
 const parts=[roc,pr,cal,dca,info],caption=[titleLine,...parts.map(i=>i.caption)].join(' ')
 const f=plate({v,title,subtitle:titleLine,caption,refs:validationRefs,rows:[[roc,pr],[cal,dca],[info]]})
 f.colors=cs
 return attachNotes(f,v,overall,[n1,n2,n3,n4,n5],false,warn)
}
