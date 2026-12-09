import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { createRoom, removeRoomMedia, updateRoom, uploadRoomMedia, type AdminRoom, type RoomInput } from '../../../api/admin/rooms';
import { apiUrl } from '../../../api/http';
import meetingImage from '../../../assets/rooms/meeting-room.jpg';
import studyImage from '../../../assets/rooms/study-room.jpg';
import { roomFormText } from '../../../i18n/admin/roomForm';
import { type PageProps } from '../AdminLayout';
import { errorMessage } from '../adminHelpers';

export type RoomFormProps = PageProps & {
  room?: AdminRoom;
};

const equipmentAliases: Record<string, string> = {
  'Wi-Fi': 'wifi',
  'Power sockets': 'power',
  Whiteboard: 'whiteboard',
  Screen: 'screen',
  Projector: 'projector',
};

export function useRoomForm(properties: RoomFormProps) {
  const { language, room } = properties;
  const navigate = useNavigate();
  const onBack = () => navigate('/admin/rooms');
  const text = roomFormText[language];
  const equipmentLabels: Record<string, string> = {
    whiteboard: text.whiteboard,
    wifi: text.wifi,
    power: text.power,
    screen: text.screen,
    projector: text.projector,
  };
  const [name, setName] = useState(room?.name ?? '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 4));
  const [type, setType] = useState<AdminRoom['type']>(room?.type ?? 'study');
  const [equipment, setEquipment] = useState<string[]>(() => (room?.equipment ?? []).map((item) => equipmentAliases[item] ?? item));
  const [availableHours, setAvailableHours] = useState<number[]>(room?.availableHours ?? Array.from({ length: 24 }, (_, hour) => hour));
  const [newEquipment, setNewEquipment] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [savedId, setSavedId] = useState(room?.id);
  const [photo, setPhoto] = useState<File>();
  const [photoPreview, setPhotoPreview] = useState('');
  const [pdf, setPdf] = useState<File>();
  const [pdfPreview, setPdfPreview] = useState('');
  const [media, setMedia] = useState({
    imageUrl: room?.imageUrl,
    pdfUrl: room?.pdfUrl,
    pdfName: room?.pdfName,
  });
  const [mediaKey, setMediaKey] = useState({ image: 0, pdf: 0 });
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);
  useEffect(() => {
    return () => {
      if (pdfPreview) URL.revokeObjectURL(pdfPreview);
    };
  }, [pdfPreview]);

  let image = type === 'study' ? studyImage : meetingImage;
  if (media.imageUrl) image = apiUrl(media.imageUrl);
  if (photoPreview) image = photoPreview;

  const roomCapacity = Number(capacity);
  const options = [...new Set([...Object.keys(equipmentLabels), ...equipment])];
  const capacityValid = Number.isSafeInteger(roomCapacity) && roomCapacity > 0 && roomCapacity <= 1000;
  const missing = [
    { id: 'room-name', label: text.name, ok: Boolean(name.trim()) },
    { id: 'room-location', label: text.location, ok: Boolean(location.trim()) },
    { id: 'room-capacity', label: `${text.capacity} (1–1000)`, ok: capacityValid },
  ].filter((field) => !field.ok);
  const isMissing = (id: string) => showMissing && missing.some((field) => field.id === id);

  function selectPhoto(file: File | undefined) {
    setPhoto(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  }
  function selectPdf(file: File | undefined) {
    setPdf(file);
    setPdfPreview(file ? URL.createObjectURL(file) : '');
  }

  async function removeMedia(kind: 'image' | 'pdf') {
    setBusy(true);
    setActionError('');
    try {
      const exists = kind === 'image' ? media.imageUrl : media.pdfUrl;
      if (savedId && exists) await removeRoomMedia(savedId, kind);
      if (kind === 'image') {
        selectPhoto(undefined);
        setMedia({ ...media, imageUrl: null });
      } else {
        selectPdf(undefined);
        setMedia({ ...media, pdfUrl: null, pdfName: null });
      }
      setMediaKey((value) => ({ ...value, [kind]: value[kind] + 1 }));
    } catch (error) {
      setActionError(errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
    }
  }

  function toggleEquipment(item: string, checked: boolean) {
    setEquipment(checked ? [...equipment, item] : equipment.filter((value) => value !== item));
  }

  function toggleHour(hour: number) {
    if (availableHours.includes(hour)) {
      setAvailableHours(availableHours.filter((value) => value !== hour));
    } else {
      setAvailableHours([...availableHours, hour].sort((a, b) => a - b));
    }
  }

  function addEquipment() {
    const item = newEquipment.trim();
    if (item && !equipment.includes(item)) setEquipment([...equipment, item]);
    setNewEquipment('');
  }

  async function save() {
    if (busy) return;
    if (missing.length > 0) {
      setShowMissing(true);
      document.getElementById(missing[0].id)?.focus();
      return;
    }
    const values: RoomInput = {
      name: name.trim(),
      location: location.trim(),
      capacity: roomCapacity,
      type,
      equipment,
      active: room?.active ?? true,
      availableHours,
    };
    setBusy(true);
    setActionError('');
    let roomSaved = false;
    try {
      const saved = savedId ? await updateRoom(savedId, values) : await createRoom(values);
      setSavedId(saved.id);
      roomSaved = true;
      if (photo) {
        setUploading(true);
        setProgress(0);
        await uploadRoomMedia(saved.id, 'image', photo, setProgress);
        setMedia((current) => ({ ...current, imageUrl: `/rooms/${saved.id}/media/image` }));
        setPhoto(undefined);
      }

      if (pdf) {
        setUploading(true);
        setProgress(0);
        await uploadRoomMedia(saved.id, 'pdf', pdf, setProgress);
        setPdf(undefined);
      }
      onBack();
    } catch (error) {
      setActionError(roomSaved ? text.photoUploadError : errorMessage(error, text.actionError));
    } finally {
      setBusy(false);
      setUploading(false);
    }
  }

  return {
    toggleEquipment,
    language,
    room,
    navigate,
    onBack,
    text,
    equipmentLabels,
    name,
    setName,
    location,
    setLocation,
    capacity,
    setCapacity,
    type,
    setType,
    equipment,
    availableHours,
    newEquipment,
    setNewEquipment,
    busy,
    deleting,
    setDeleting,
    showMissing,
    actionError,
    photo,
    pdf,
    pdfPreview,
    media,
    mediaKey,
    progress,
    uploading,
    image,
    options,
    missing,
    isMissing,
    selectPhoto,
    selectPdf,
    removeMedia,
    toggleHour,
    addEquipment,
    save,
  };
}
