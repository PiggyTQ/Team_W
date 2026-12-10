import React,{useState} from 'react';
import {useLanguage} from './i18n/render';
import './localized-file-input.css';

export default function LocalizedFileInput({fileName, onChange, ...props}) {
  const [selectedName,setSelectedName] = useState('');
  const english = useLanguage()==='en';
  const displayedName = fileName ?? selectedName;
  const empty = english?'No file chosen':'未选择文件';

  async function change(event) {
    const input = event.currentTarget;
    setSelectedName(input.files[0]?.name || '');
    try {
      await onChange(event);
    } finally {
      setSelectedName(input.files[0]?.name || '');
    }
  }

  return <span className="localized-file-input">
    <input {...props} type="file" translate="no" title={displayedName || empty} onChange={change}/>
    <span className="localized-file-button" aria-hidden="true">{english?'Choose file':'选择文件'}</span>
    <span className="localized-file-name" aria-hidden="true" translate="no">
      {displayedName || empty}
    </span>
  </span>;
}
