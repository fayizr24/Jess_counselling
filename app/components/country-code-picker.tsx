"use client";

import {cloneElement,useEffect,useId,useRef,useState,type ReactElement,type ComponentPropsWithRef} from "react";
import {usePickerDismissal} from "../lib/use-picker-dismissal";

export function CountryCodePicker({children}:{children:ReactElement<ComponentPropsWithRef<"select">>}) {
  const id=useId(), root=useRef<HTMLSpanElement>(null), select=useRef<HTMLSelectElement>(null);
  const trigger=useRef<HTMLButtonElement>(null), list=useRef<HTMLSpanElement>(null);
  const [left,setLeft]=useState(8);
  const [open,setOpen]=useState(false), [active,setActive]=useState(1), [label,setLabel]=useState("");
  const close=()=>setOpen(false);
  usePickerDismissal(root,open,close);

  useEffect(()=>{
    const form=select.current?.form;
    const reset=()=>{setLabel("");close()};
    form?.addEventListener("reset",reset);
    return ()=>form?.removeEventListener("reset",reset);
  },[]);
  useEffect(()=>{
    if(!open)return;
    const panel=list.current, option=document.getElementById(`${id}-${active}`);
    if(!panel||!option)return;
    if(option.offsetTop<panel.scrollTop)panel.scrollTop=option.offsetTop;
    else if(option.offsetTop+option.offsetHeight>panel.scrollTop+panel.clientHeight){
      panel.scrollTop=option.offsetTop+option.offsetHeight-panel.clientHeight;
    }
  },[active,id,open]);

  useEffect(()=>{
    if(!open)return;
    const align=()=>{
      const anchor=trigger.current?.getBoundingClientRect();
      if(anchor)setLeft(Math.max(8,Math.min(anchor.left,window.innerWidth-298)));
    };
    align();
    window.addEventListener("resize",align);
    return ()=>window.removeEventListener("resize",align);
  },[open]);

  const show=()=>{
    setActive(Math.max(1,select.current?.selectedIndex??1));
    setOpen(true);
  };
  const choose=(index:number)=>{
    const field=select.current;
    if(!field||index<1||index>=field.options.length)return;
    field.selectedIndex=index;
    field.dispatchEvent(new Event("change",{bubbles:true}));
    close();
    trigger.current?.focus();
  };

  const options=open&&select.current?Array.from(select.current.options).slice(1):[];
  const name=children.props["aria-label"];
  return <span className="country-code-picker" ref={root} onBlur={event=>{
    if(!event.currentTarget.contains(event.relatedTarget as Node|null))close();
  }}>
    {cloneElement(children,{
      ref:select,className:"country-code-native",tabIndex:-1,"aria-hidden":true,
      onChange:event=>{
        setLabel(event.currentTarget.selectedOptions[0]?.value?event.currentTarget.selectedOptions[0].text:"");
        children.props.onChange?.(event);
      },
      onInvalid:event=>{
        event.preventDefault();
        children.props.onInvalid?.(event);
        trigger.current?.focus();
        show();
      },
    })}
    <button ref={trigger} type="button" className="country-code-trigger" role="combobox"
      aria-label={name} aria-expanded={open} aria-controls={open?`${id}-list`:undefined}
      aria-activedescendant={open?`${id}-${active}`:undefined}
      onClick={()=>open?close():show()} onKeyDown={event=>{
        if(event.key==="Escape"&&open){event.preventDefault();close();return}
        if(["ArrowDown","ArrowUp","Home","End"].includes(event.key)){
          event.preventDefault();
          if(!open){show();return}
          const last=(select.current?.options.length??2)-1;
          setActive(previous=>event.key==="Home"?1:event.key==="End"?last:
            Math.max(1,Math.min(last,previous+(event.key==="ArrowDown"?1:-1))));
        }
        if(open&&(event.key==="Enter"||event.key===" ")){event.preventDefault();choose(active)}
      }}><span>{label||"Country code"}</span><span aria-hidden="true">▾</span></button>
    {open&&<span className="country-code-options" id={`${id}-list`} ref={list} style={{left}} role="listbox" aria-label={name}>
      {options.map((option,index)=><span id={`${id}-${index+1}`} key={index} role="option"
        aria-selected={option.selected} data-preferred={index<7||undefined}
        data-divider={index===6||undefined} data-active={index+1===active||undefined}
        onPointerDown={event=>event.preventDefault()} onClick={()=>choose(index+1)}>{option.text}</span>)}
    </span>}
  </span>;
}
