import { useState, useEffect, useRef } from 'react';
import io, { Socket } from 'socket.io-client';
import jsPDF from 'jspdf';
import { Html5QrcodeScanner } from 'html5-qrcode';
import Map from './components/Map';
import './App.css';

// Determinar URL del socket según el entorno (local o Docker)
const socketUrl = window.location.hostname === 'localhost' 
  ? 'http://localhost:3001' 
  : 'http://backend:3001';
const socket: Socket = io(socketUrl);

// Datos simulados de envíos
const shipmentsDB = [
  {
    trackingNumber: '1UP-12345',
    position: { lat: 34.0522, lng: -118.2437 },
    status: 'pending',
    address: 'Centro de distribución, Los Ángeles, CA'
  },
  {
    trackingNumber: '1UP-67890',
    position: { lat: 33.7415, lng: -118.2415 },
    status: 'in_transit',
    address: 'Puerto de Los Ángeles, CA'
  },
  {
    trackingNumber: '1UP-ABCDE',
    position: { lat: 33.9425, lng: -118.4081 },
    status: 'customs',
    address: 'Aduana, Aeropuerto LAX'
  }
];

function App() {
  const [currentShipment, setCurrentShipment] = useState(shipmentsDB[0]);
  const [isConnected, setIsConnected] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    socket.on('connect', () => {
      console.log('Conectado al servidor');
      setIsConnected(true);
    });
    socket.on('location-updated', (data) => {
      console.log('Actualización recibida:', data);
      setCurrentShipment(prev => ({
        ...prev,
        position: data.position,
        status: data.status,
        address: data.status === 'in_transit' ? 'Puerto de Los Ángeles, CA' : prev.address
      }));
    });
    socket.on('disconnect', () => setIsConnected(false));
    return () => {
      socket.off('connect');
      socket.off('location-updated');
      socket.off('disconnect');
    };
  }, []);

  const updateLocation = () => {
    if (currentShipment.trackingNumber === '1UP-12345') {
      const newData = {
        position: { lat: 33.7415, lng: -118.2415 },
        status: 'in_transit'
      };
      socket.emit('update-location', newData);
      setCurrentShipment(prev => ({
        ...prev,
        position: newData.position,
        status: newData.status,
        address: 'Puerto de Los Ángeles, CA'
      }));
    } else {
      alert('El botón de avance solo está configurado para el envío 1UP-12345');
    }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    const statusText = getStatusText(currentShipment.status);
    doc.setFillColor(30, 58, 138);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text('Comprobante de Envío - 1UP Cargo', 20, 25);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.text(`Número de tracking: ${currentShipment.trackingNumber}`, 20, 60);
    doc.text(`Estado actual: ${statusText}`, 20, 75);
    doc.text(`Ubicación: ${currentShipment.address}`, 20, 90);
    doc.text(`Coordenadas: ${currentShipment.position.lat.toFixed(4)}, ${currentShipment.position.lng.toFixed(4)}`, 20, 105);
    doc.text(`Fecha: ${new Date().toLocaleString()}`, 20, 120);
    doc.setDrawColor(59, 130, 246);
    doc.line(20, 135, 190, 135);
    doc.setFontSize(10);
    doc.text('Documento generado automáticamente por sistema de tracking 1UP Cargo.', 20, 145);
    doc.save(`tracking_${currentShipment.trackingNumber}.pdf`);
  };

  const getStatusText = (status: string) => {
    switch(status) {
      case 'pending': return 'Pendiente - Centro de distribución';
      case 'in_transit': return 'En tránsito';
      case 'customs': return 'En aduana';
      case 'delivered': return 'Entregado';
      default: return 'Desconocido';
    }
  };

  const startScanner = () => {
    setScanning(true);
    setTimeout(() => {
      const scanner = new Html5QrcodeScanner(
        'qr-reader',
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false
      );
      scanner.render(onScanSuccess, onScanError);
      scannerRef.current = scanner;
    }, 100);
  };

  const onScanSuccess = (decodedText: string) => {
    const found = shipmentsDB.find(s => s.trackingNumber === decodedText);
    if (found) {
      setCurrentShipment(found);
      alert(`✅ Envío encontrado: ${decodedText}\nUbicación: ${found.address}`);
    } else {
      alert(`❌ No se encontró el envío con tracking: ${decodedText}`);
    }
    if (scannerRef.current) {
      scannerRef.current.clear();
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const onScanError = (err: string) => {
    console.warn('Error de escaneo:', err);
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.clear();
      }
    };
  }, []);

  return (
    <div className="app">
      <h1>📦 1UP Cargo • Tracking en tiempo real</h1>
      
      <div className="info">
        <div>
          <p><strong>🔖 Número de tracking:</strong> {currentShipment.trackingNumber}</p>
          <p><strong>📍 Estado actual:</strong> {getStatusText(currentShipment.status)}</p>
          <p><strong>🗺️ Ubicación:</strong> {currentShipment.address}</p>
        </div>
        <div>
          <span className="socket-status">
            {isConnected ? '✅ Socket conectado' : '❌ Sin conexión'}
          </span>
        </div>
      </div>

      <div className="button-group">
        <button onClick={updateLocation} className="btn btn-primary">
          🚚 Simular avance a puerto
        </button>
        <button onClick={generatePDF} className="btn btn-secondary">
          📄 Descargar comprobante PDF
        </button>
        <button onClick={startScanner} className="btn" style={{ background: '#8b5cf6', color: 'white' }}>
          📷 Escanear QR (cámara)
        </button>
      </div>

      {scanning && (
        <div style={{ margin: '1rem', padding: '1rem', background: '#f1f5f9', borderRadius: '1rem' }}>
          <p style={{ marginBottom: '0.5rem' }}>🔍 Apunta la cámara a un código QR que contenga un tracking number (ej: 1UP-67890)</p>
          <div id="qr-reader" style={{ width: '100%', maxWidth: '500px', margin: '0 auto' }}></div>
          <button onClick={() => setScanning(false)} className="btn" style={{ marginTop: '1rem', background: '#ef4444', color: 'white' }}>
            Cancelar
          </button>
        </div>
      )}

      <div className="map-container">
        <Map latitude={currentShipment.position.lat} longitude={currentShipment.position.lng} title={currentShipment.address} />
      </div>
      
      <p className="note">
        📍 Demo completa: mapa, Socket.io, PDF, QR scanner, y Docker<br />
        Escanea un código con tracking number (1UP-12345, 1UP-67890 o 1UP-ABCDE)
      </p>
    </div>
  );
}

export default App;