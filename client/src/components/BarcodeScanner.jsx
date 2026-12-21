
import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { FiCamera, FiCameraOff, FiSearch } from 'react-icons/fi';
import toast from 'react-hot-toast';

export default function BarcodeScanner({
  onScan,
  label = 'Scan product barcode',
  placeholder = 'Enter barcode manually',
  compact = false,
}) {
  const [value, setValue] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [starting, setStarting] = useState(false);

  const videoRef = useRef(null);
  const readerRef = useRef(null);
  const controlsRef = useRef(null);
  const scannedRef = useRef(false);

  const stopCamera = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;

    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject
        .getTracks()
        .forEach((track) => track.stop());

      videoRef.current.srcObject = null;
    }

    setCameraOn(false);
    setStarting(false);
  };

  const submit = (raw = value) => {
    const code = String(raw || '').trim();

    if (!code) {
      toast.error('Please enter a barcode.');
      return;
    }

    setValue('');
    onScan?.(code);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error('Camera access requires HTTPS or localhost.');
      return;
    }

    try {
      setStarting(true);
      scannedRef.current = false;

      const reader = new BrowserMultiFormatReader();
      readerRef.current = reader;

      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          if (result && !scannedRef.current) {
            scannedRef.current = true;

            const code = result.getText();

            stopCamera();
            submit(code);
          }
        }
      );

      controlsRef.current = controls;
      setCameraOn(true);
      setStarting(false);
    } catch (error) {
      stopCamera();
      toast.error(
        error?.message || 'Unable to start camera. Check camera permission.'
      );
    }
  };

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();

      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject
          .getTracks()
          .forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <div className="space-y-3">
      <label className="block text-sm text-slate-400">
        {label}
      </label>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          inputMode="numeric"
          className="input-modern min-w-0 flex-1"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => submit()}
            className="btn-secondary flex-1 inline-flex items-center justify-center gap-2"
          >
            <FiSearch />
            Find
          </button>

          <button
            type="button"
            onClick={cameraOn ? stopCamera : startCamera}
            disabled={starting}
            className="btn-primary flex-1 inline-flex items-center justify-center gap-2"
          >
            {cameraOn ? <FiCameraOff /> : <FiCamera />}
            {starting ? 'Opening...' : cameraOn ? 'Stop' : 'Scan'}
          </button>
        </div>
      </div>

      <div className={cameraOn || starting ? 'block' : 'hidden'}>
        <div className="scanner-frame overflow-hidden rounded-xl border border-slate-600 bg-black">
          <video
            ref={videoRef}
            muted
            playsInline
            className="w-full max-h-80 object-cover"
          />
        </div>

        <p className="mt-2 text-xs text-slate-400">
          Point your rear camera at the product barcode.
        </p>
      </div>

      <p className="text-xs text-slate-500">
        You can also use a USB barcode scanner or enter the barcode manually.
      </p>
    </div>
  );
}
