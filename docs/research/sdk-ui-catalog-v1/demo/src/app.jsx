import './main.css';
import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Alert} from '@openai/apps-sdk-ui/components/Alert';
import {AppsSDKUIProvider} from '@openai/apps-sdk-ui/components/AppsSDKUIProvider';
import {Avatar,AvatarGroup} from '@openai/apps-sdk-ui/components/Avatar';
import {Badge} from '@openai/apps-sdk-ui/components/Badge';
import {Button,ButtonLink,CopyButton} from '@openai/apps-sdk-ui/components/Button';
import {Checkbox} from '@openai/apps-sdk-ui/components/Checkbox';
import {CodeBlock,CodeBlockBase} from '@openai/apps-sdk-ui/components/CodeBlock';
import {DatePicker} from '@openai/apps-sdk-ui/components/DatePicker';
import {DateRangePicker} from '@openai/apps-sdk-ui/components/DateRangePicker';
import {EmptyMessage} from '@openai/apps-sdk-ui/components/EmptyMessage';
import * as Icons from '@openai/apps-sdk-ui/components/Icon';
import {Image} from '@openai/apps-sdk-ui/components/Image';
import {CircularProgress,LoadingDots,LoadingIndicator} from '@openai/apps-sdk-ui/components/Indicator';
import {Input} from '@openai/apps-sdk-ui/components/Input';
import {Markdown} from '@openai/apps-sdk-ui/components/Markdown';
import {Menu} from '@openai/apps-sdk-ui/components/Menu';
import {Popover} from '@openai/apps-sdk-ui/components/Popover';
import {RadioGroup} from '@openai/apps-sdk-ui/components/RadioGroup';
import {SegmentedControl} from '@openai/apps-sdk-ui/components/SegmentedControl';
import {Select} from '@openai/apps-sdk-ui/components/Select';
import {SelectControl} from '@openai/apps-sdk-ui/components/SelectControl';
import {ShimmerText,ShimmerableText} from '@openai/apps-sdk-ui/components/ShimmerText';
import {Slider} from '@openai/apps-sdk-ui/components/Slider';
import {Switch} from '@openai/apps-sdk-ui/components/Switch';
import {TagInput} from '@openai/apps-sdk-ui/components/TagInput';
import {TextLink} from '@openai/apps-sdk-ui/components/TextLink';
import {Textarea} from '@openai/apps-sdk-ui/components/Textarea';
import {CopyTooltip,Tooltip} from '@openai/apps-sdk-ui/components/Tooltip';
import {Animate,AnimateLayout,AnimateLayoutGroup,SlotTransitionGroup,TransitionGroup} from '@openai/apps-sdk-ui/components/Transition';
const png="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="144" height="72" viewBox="0 0 144 72"><rect width="144" height="72" fill="#dce9b6"/><circle cx="111" cy="23" r="12" fill="#da914c"/><path d="M0 72 44 18l34 39 15-17 51 32z" fill="#557545"/></svg>');
const groups=[
['Alert','通知'],['AppsSDKUIProvider','共通設定'],['Avatar','人物表示'],['Badge','バッジ'],['Button','ボタン'],['Checkbox','チェック欄'],['CodeBlock','コード'],['DatePicker','日付'],['DateRangePicker','期間'],['EmptyMessage','空状態'],['Icon','アイコン'],['Image','画像'],['Indicator','進捗・待機'],['Input','一行入力'],['Markdown','文書'],['Menu','メニュー'],['Popover','補助パネル'],['RadioGroup','単一選択'],['SegmentedControl','区分切替'],['Select','プルダウン'],['SelectControl','選択欄の外枠'],['ShimmerText','読込中の文字'],['Slider','範囲入力'],['Switch','オン・オフ'],['TagInput','タグ入力'],['TextLink','テキストリンク'],['Textarea','複数行入力'],['Tooltip','補足説明'],['Transition','遷移・再配置']];
const iconKeys=Object.keys(Icons).sort();
const options=[{value:'a',label:'一覧'},{value:'b',label:'カード'},{value:'c',label:'使用不可',disabled:true}];
const countable=(n)=>n%2?'B':'A';
function RouterLink(props){return <a {...props} data-provider-link="true"/>}
function Demo({name}) {
 const [n,setN]=useState(0),[flag,setFlag]=useState(false),[value,setValue]=useState('a'),[text,setText]=useState(''),[date,setDate]=useState(null),[tags,setTags]=useState([]),[sample,setSample]=useState('');
 const tap=()=>setN(i=>i+1),toggle=()=>setFlag(f=>!f);
 const ctl=(a,b)=> <button className="ctrl" type="button" onClick={toggle}>{flag?b:a}</button>;
 const status=t=><output aria-live="polite">{t}</output>;
 switch(name){
 case 'Alert':return <>{ctl('エラー表示','標準表示')}<Alert color={flag?'danger':'success'} title={flag?'照合不一致':'表示例'} description="この実験は外部に送信しません。"/></>;
 case 'AppsSDKUIProvider':return <AppsSDKUIProvider linkComponent={RouterLink}><TextLink href="#AppsSDKUIProvider">Provider配下の独自リンク</TextLink><p>リンク描画先の差替え。リンク自体は公式TextLink。</p></AppsSDKUIProvider>;
 case 'Avatar':return <><AvatarGroup size={36}><Avatar name="Yama" onClick={tap}/><Avatar imageUrl={png} name="Naka"/><Avatar overflowCount={3}/></AvatarGroup>{status('人物表示の操作回数 '+n)}</>;
 case 'Badge':return <>{ctl('警告色に','成功色に')}<div className="row">{(/** @type {const} */ (['soft','solid','outline'])).map(t=><Badge key={t} variant={t} color={flag?'warning':'success'}>{t}</Badge>)}</div></>;
 case 'Button':return <>{ctl('ボタン無効','ボタン有効')}<div className="row"><Button color="primary" onClick={tap} disabled={flag}>実行</Button><Button color="primary" loading>処理中</Button><ButtonLink href="#Button">ButtonLink</ButtonLink><CopyButton color="secondary" aria-label="教材文字をコピー" copyValue="sandbox only"/></div>{status('実行回数 '+n)}<small>コピー対象は教材文字のみ。Clipboard権限に依存。</small></>;
 case 'Checkbox':return <><Checkbox checked={flag} onCheckedChange={setFlag} label="候補を選ぶ"/><Checkbox label="使用不可" disabled/>{status(flag?'選択あり':'未選択')}</>;
 case 'CodeBlock':return <><CodeBlock language="javascript">{'const result = 2 + 3;'}</CodeBlock><CodeBlockBase><CodeBlockBase.CopyButton copyValue="2 + 3"/><CodeBlockBase.Code language="javascript">{'2 + 3'}</CodeBlockBase.Code></CodeBlockBase></>;
 case 'DatePicker':return <><div className="stack"><label htmlFor="date-demo">実施日</label><DatePicker triggerDateFormat="yyyy/LL/dd" id="date-demo" placeholder="実施日を選択" value={date} onChange={setDate}/></div>{status(date?.toISODate()??'未選択')}</>;
 case 'DateRangePicker':return <><div aria-label="旅行期間"><DateRangePicker placeholder="旅行期間を選択" value={date} onChange={setDate}/></div>{status(date?.map(x=>x.toISODate()).join(' 〜 ')??'未選択')}</>;
 case 'EmptyMessage':return <>{!flag?<EmptyMessage fill="none"><EmptyMessage.Icon><Icons.Search/></EmptyMessage.Icon><EmptyMessage.Title>該当なし</EmptyMessage.Title><EmptyMessage.Description>空状態の表示例です。</EmptyMessage.Description><EmptyMessage.ActionRow><Button color="primary" onClick={toggle}>見本を追加</Button></EmptyMessage.ActionRow></EmptyMessage>:<><p>サンプル1件</p>{ctl('追加','空に戻す')}</>}</>;
 case 'Icon':return <><label htmlFor="icon-search">エクスポート名で検索</label><input id="icon-search" className="ctrl" value={text} onChange={e=>setText(e.target.value)}/>{status(iconKeys.length+' 個。初期表示は代表12個、検索で追加。')}<div className="gallery">{(text?iconKeys.filter(k=>k.toLowerCase().includes(text.toLowerCase())):iconKeys.slice(0,12)).map(k=>{const Glyph=Icons[k];return <div key={k}><Glyph width={24} height={24} aria-hidden="true"/><span>{k}</span></div>})}</div></>;
 case 'Image':return <>{ctl('読込失敗を試す','正常画像に戻す')}<Image src={flag?'data:image/png;base64,invalid':png} alt="緑の山と橙色の太陽" forceRenderAfterLoadFail onLoad={()=>setSample('画像読込み成功')} onError={()=>setSample('画像読込み失敗')}/>{status(sample)}</>;
 case 'Indicator':return <><button className="ctrl" onClick={tap}>25ずつ進める</button><div className="row"><CircularProgress progress={(n%5)*25} aria-label="見本進捗"/><LoadingDots aria-hidden="true"/><LoadingIndicator aria-hidden="true"/></div>{status('見本進捗 '+(n%5)*25+'%（実タスクではない）')}</>;
 case 'Input':return <>{ctl('エラー表示','標準表示')}<div className="stack"><label htmlFor="input-demo">文字入力</label><Input id="input-demo" value={text} invalid={flag} aria-invalid={flag} onChange={e=>setText(e.target.value)}/></div>{status(text||'空欄')}</>;
 case 'Markdown':return <><label className="stack">Markdown原稿<textarea className="ctrl" rows={3} placeholder="空欄なら見本" value={text} onChange={e=>setText(e.target.value)}/></label><Markdown skipHtml disallowedElements={['img']} urlTransform={url=>url.startsWith('#')?url:''}>{text||'**強調**と一覧\n\n- 条件A\n- 条件B'}</Markdown></>;
 case 'Menu':return <><Menu><Menu.Trigger><Button color="primary">操作メニュー</Button></Menu.Trigger><Menu.Content><Menu.Item onSelect={()=>setValue('a')}>一覧</Menu.Item><Menu.Item onSelect={()=>setValue('b')}>カード</Menu.Item><Menu.Separator/><Menu.CheckboxItem checked={flag} onCheckedChange={setFlag}>詳細を表示</Menu.CheckboxItem><Menu.Item disabled>使用不可</Menu.Item></Menu.Content></Menu>{status(value+' / 詳細 '+String(flag))}</>;
 case 'Popover':return <><Popover open={flag} onOpenChange={setFlag}><Popover.Trigger><Button color="primary">補足を開く</Button></Popover.Trigger><Popover.Content minWidth={0}><p>移動しない補助パネルです。</p><Button color="primary" onClick={toggle}>閉じる</Button></Popover.Content></Popover>{status(flag?'開いている':'閉じている')}</>;
 case 'RadioGroup':return <><RadioGroup aria-label="表示方式ラジオ" value={value} onChange={setValue}><RadioGroup.Item value="a">一覧</RadioGroup.Item><RadioGroup.Item value="b">カード</RadioGroup.Item></RadioGroup>{status(value)}</>;
 case 'SegmentedControl':return <><SegmentedControl value={value} onChange={setValue} aria-label="区分選択"><SegmentedControl.Option value="a">一覧</SegmentedControl.Option><SegmentedControl.Option value="b">カード</SegmentedControl.Option></SegmentedControl>{status(value)}</>;
 case 'Select':return <><label htmlFor="select-demo">表示方式</label><Select id="select-demo" value={value} onChange={o=>setValue(o.value)} options={options}/>{status(value)}</>;
 case 'SelectControl':return <><SelectControl aria-label="外枠の操作例" block={false} selected={flag} onInteract={toggle}>{flag?'選択状態':'未選択'}</SelectControl>{status('候補リストは持たない部品')}</>;
 case 'ShimmerText':return <>{ctl('動きを止める','動きを再開')}<p>{flag?'読込中（静止）':<ShimmerText as="span">読込中</ShimmerText>}</p><p><ShimmerableText as="span" shimmer={!flag}>切替可能な光沢</ShimmerableText></p></>;
 case 'Slider':return <><Slider label="見本スライダー" min={0} max={100} step={5} value={n} onChange={setN}/>{status(n+'%')}</>;
 case 'Switch':return <><Switch label="通知の切替" checked={flag} onCheckedChange={setFlag}/>{status(flag?'オン':'オフ')}</>;
 case 'TagInput':return <><label htmlFor="tag-demo">タグを追加（Enter）</label><TagInput id="tag-demo" value={tags} onChange={setTags} maxTags={4} validator={v=>v.length>=2}/>{status(tags.map(t=>t.value+(!t.valid?'（無効）':'')).join('、')||'タグなし')}</>;
 case 'TextLink':return <TextLink href="#TextLink">この見本へ移動</TextLink>;
 case 'Textarea':return <div className="stack"><label htmlFor="area-demo">説明文</label><Textarea id="area-demo" value={text} onChange={e=>setText(e.target.value)}/>{status(text.length+' 文字')}</div>;
 case 'Tooltip':return <div className="row"><Tooltip content="フォーカスまたはホバーで表示"><Button color="primary">補足ツールチップ</Button></Tooltip><CopyTooltip copyValue="sandbox only"><Button color="primary">教材文字をコピー</Button></CopyTooltip></div>;
 case 'Transition':return <><button className="ctrl" onClick={tap}>A/Bを切り替える</button><ul className="stack">
 <li>Animate: <Animate as="span" transitionPosition="static" enter={{opacity:1,duration:250}} exit={{opacity:0,duration:250}}><span key={n}>{countable(n)}</span></Animate></li>
 <li>TransitionGroup: <TransitionGroup as="span" enterDuration={200} exitDuration={200}><span key={n}>{countable(n)}</span></TransitionGroup></li>
 <li>SlotTransitionGroup: <SlotTransitionGroup enterDuration={200} exitDuration={200}><span key={n}>{countable(n)}</span></SlotTransitionGroup></li>
 <li>AnimateLayout: <AnimateLayout as="span"><span key={n}>{countable(n)}</span></AnimateLayout></li>
 <li>AnimateLayoutGroup: <AnimateLayoutGroup as="span">{(n%2?['B','A']:['A','B']).map(k=><span key={k}>{k} </span>)}</AnimateLayoutGroup></li>
 </ul>{status('現在 '+countable(n))}</>;
 default:return null;
 }
}
const source='https://github.com/openai/apps-sdk-ui/tree/5a30ccba75283dd826ee99dfc506d87fde420a9f/src/components/';
function App(){
 const [theme,setTheme]=useState('light'),[q,setQ]=useState(''),[one,setOne]=useState('');
 const shown=groups.filter(([k,j])=>(!one||k===one)&&(k+' '+j).toLowerCase().includes(q.toLowerCase().trim()));
 useEffect(()=>{const sync=()=>{const name=location.hash.slice(1);if(groups.some(([k])=>k===name)){setQ('');setOne(name);}};sync();window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync)},[]);
 return <main className="lab"><header><div className="topline"><span className="badg">B：公式公開部品</span><span>@openai/apps-sdk-ui 0.2.2 / npm</span></div><h1>公式SDK UI 実動作ラボ</h1><p>公式npm部品の操作見本です。説明・状態の管理はMuseumの教材側。ChatGPTホスト・AI・MCPとは接続していません。</p><div className="topline"><button className="ctrl" aria-pressed={theme==='dark'} onClick={()=>{const next=theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;setTheme(next)}}>ダークテーマ</button><label htmlFor="family-search">部品検索</label><input id="family-search" value={q} onChange={e=>{setOne('');setQ(e.target.value)}} placeholder="Menu / 補助パネル"/>{one&&<button className="ctrl" onClick={()=>{history.replaceState(null,'',location.href.split('#')[0]);setOne('')}}>全系統を表示</button>}</div><p aria-live="polite">{shown.length} / {groups.length} 系統</p><p className="caption">これは公開API全個別操作の検証ではありません。コピーとタッチ・読み上げは環境に依存します。</p></header><div className="wall">{shown.map(([k,j])=><section id={k} className={'demo'+(k==='Icon'?' span-all':'')} key={k} aria-labelledby={k+'-heading'}><h2 id={k+'-heading'}>{k} <span className="caption">{j}</span></h2><div className="cell"><Demo name={k}/></div><details><summary>出典・来歴</summary><p><a className="source" href={source+k}>固定リリースの公式ソース</a></p><p><code>{'@openai/apps-sdk-ui/components/'+k}</code></p></details></section>)}</div></main>;
}
createRoot(document.getElementById('root')).render(<App/>)
