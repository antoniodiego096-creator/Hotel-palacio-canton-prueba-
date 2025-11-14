import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Modal,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { db, auth } from "../../../firebase/config";
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  orderBy,
} from "firebase/firestore";

const { width } = Dimensions.get('window');

export default function HabitacionesScreen() {
  const [rooms, setRooms] = useState([]);
  const [guestName, setGuestName] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [userRole, setUserRole] = useState(null);
  const [isConnected, setIsConnected] = useState(true);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState("todos");
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [newRoomNumber, setNewRoomNumber] = useState("");
  const [newRoomType, setNewRoomType] = useState("Habitación sencilla estándar");
  const [newRoomFloor, setNewRoomFloor] = useState("baja");
  const [newRoomBed, setNewRoomBed] = useState("matrimonial");

  const roomTypes = [
    "Habitación sencilla estándar",
    "Habitación familiar",
    "Suite con balcón",
    "Suite ejecutiva",
    "Habitación doble",
    "Habitación premium"
  ];

  const bedTypes = [
    "matrimonial",
    "king size",
    "2 matrimoniales",
    "2 individuales",
    "matrimonial + individual"
  ];

  const floors = ["baja", "alta", "penthouse"];

  useEffect(() => {
    const fetchUserRole = async () => {
      if (!auth.currentUser) return;
      try {
        const userDoc = await getDoc(doc(db, "users", auth.currentUser.uid));
        if (userDoc.exists()) setUserRole(userDoc.data().role);
      } catch (error) {
        console.error("Error obteniendo rol:", error);
      }
    };
    fetchUserRole();
  }, []);

  useEffect(() => {
    let unsubscribe;
    const initializeAndSubscribe = async () => {
      try {
        const snap = await getDocs(collection(db, "rooms"));
        if (snap.empty) {
          for (const room of initialRooms) {
            const roomRef = doc(db, "rooms", room.number);
            await setDoc(roomRef, {
              ...room,
              status: "libre",
              guestName: "",
              contactPhone: "",
              contactEmail: "",
              notes: "",
              checkInBy: "",
              cleanedBy: "",
              maintainedBy: "",
              maintenanceReport: "",
              lastUpdated: new Date(),
            });
          }
        }

        const q = query(collection(db, "rooms"), orderBy("number"));
        unsubscribe = onSnapshot(
          q,
          (snapshot) => {
            const roomsData = snapshot.docs.map((d) => ({
              id: d.id,
              ...d.data(),
            }));
            setRooms(roomsData);
            setIsConnected(true);
            setLoading(false);
          },
          (error) => {
            console.error("Error en suscripción:", error);
            setIsConnected(false);
            setLoading(false);
          }
        );
      } catch (error) {
        console.error("Error inicializando habitaciones:", error);
        Alert.alert("Error", "No se pudieron cargar las habitaciones");
        setLoading(false);
      }
    };
    initializeAndSubscribe();
    return () => unsubscribe && unsubscribe();
  }, []);

  // Función para verificar si el usuario tiene permisos de encargada
  const hasManagerPermissions = () => {
    return userRole === "encargada" || userRole === "administrador";
  };

  // Función para agregar nueva habitación
  const handleAddRoom = async () => {
    if (!newRoomNumber.trim()) {
      Alert.alert("Error", "El número de habitación es requerido");
      return;
    }

    // Verificar si la habitación ya existe
    const roomExists = rooms.find(room => room.number === newRoomNumber);
    if (roomExists) {
      Alert.alert("Error", "Ya existe una habitación con este número");
      return;
    }

    try {
      const roomRef = doc(db, "rooms", newRoomNumber);
      await setDoc(roomRef, {
        number: newRoomNumber,
        tipo: newRoomType,
        planta: newRoomFloor,
        cama: newRoomBed,
        status: "libre",
        guestName: "",
        contactPhone: "",
        contactEmail: "",
        notes: "",
        checkInBy: "",
        cleanedBy: "",
        maintainedBy: "",
        maintenanceReport: "",
        lastUpdated: new Date(),
        createdBy: auth.currentUser?.uid || "",
      });

      Alert.alert("Éxito", "Habitación agregada correctamente");
      setShowRoomModal(false);
      setNewRoomNumber("");
      setNewRoomType("Habitación sencilla estándar");
      setNewRoomFloor("baja");
      setNewRoomBed("matrimonial");
    } catch (error) {
      console.error("Error agregando habitación:", error);
      Alert.alert("Error", "No se pudo agregar la habitación");
    }
  };

  // Función para editar habitación
  const handleEditRoom = async () => {
    if (!editingRoom || !newRoomNumber.trim()) {
      Alert.alert("Error", "Datos incompletos");
      return;
    }

    try {
      const roomRef = doc(db, "rooms", editingRoom.id);
      await updateDoc(roomRef, {
        number: newRoomNumber,
        tipo: newRoomType,
        planta: newRoomFloor,
        cama: newRoomBed,
        lastUpdated: new Date(),
      });

      Alert.alert("Éxito", "Habitación actualizada correctamente");
      setShowRoomModal(false);
      setEditingRoom(null);
      setNewRoomNumber("");
    } catch (error) {
      console.error("Error editando habitación:", error);
      Alert.alert("Error", "No se pudo actualizar la habitación");
    }
  };

  // Función para eliminar habitación
  const handleDeleteRoom = async (room) => {
    if (room.status === "ocupado") {
      Alert.alert("Error", "No se puede eliminar una habitación ocupada");
      return;
    }

    Alert.alert(
      "Confirmar eliminación",
      `¿Estás segura de que deseas eliminar la habitación ${room.number}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteDoc(doc(db, "rooms", room.id));
              Alert.alert("Éxito", "Habitación eliminada correctamente");
            } catch (error) {
              console.error("Error eliminando habitación:", error);
              Alert.alert("Error", "No se pudo eliminar la habitación");
            }
          },
        },
      ]
    );
  };

  // Abrir modal para editar habitación
  const openEditRoomModal = (room) => {
    setEditingRoom(room);
    setNewRoomNumber(room.number);
    setNewRoomType(room.tipo);
    setNewRoomFloor(room.planta);
    setNewRoomBed(room.cama);
    setShowRoomModal(true);
  };

  // Cerrar modal y resetear valores
  const closeRoomModal = () => {
    setShowRoomModal(false);
    setEditingRoom(null);
    setNewRoomNumber("");
    setNewRoomType("Habitación sencilla estándar");
    setNewRoomFloor("baja");
    setNewRoomBed("matrimonial");
  };

  // Resto de las funciones existentes (validateField, handleFieldChange, handleCheckIn, etc.)
  const validateField = (field, value) => {
    const newErrors = { ...errors };
    switch (field) {
      case 'guestName':
        if (!value.trim()) {
          newErrors.guestName = "El nombre completo es obligatorio";
        } else if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{2,50}$/.test(value.trim())) {
          newErrors.guestName = "El nombre debe contener solo letras y espacios (2-50 caracteres)";
        } else {
          delete newErrors.guestName;
        }
        break;
      case 'contactPhone':
        if (!value.trim()) {
          newErrors.contactPhone = "El teléfono es obligatorio";
        } else if (!/^[0-9]{10}$/.test(value.replace(/\s/g, ''))) {
          newErrors.contactPhone = "El teléfono debe contener exactamente 10 dígitos";
        } else {
          delete newErrors.contactPhone;
        }
        break;
      case 'contactEmail':
        if (!value.trim()) {
          newErrors.contactEmail = "El correo electrónico es obligatorio";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
          newErrors.contactEmail = "Ingrese un correo electrónico válido";
        } else {
          delete newErrors.contactEmail;
        }
        break;
      case 'selectedRoom':
        if (!value) {
          newErrors.selectedRoom = "Debe seleccionar una habitación";
        } else {
          delete newErrors.selectedRoom;
        }
        break;
      case 'notes':
        if (value.length > 200) {
          newErrors.notes = "Las notas no pueden exceder los 200 caracteres";
        } else {
          delete newErrors.notes;
        }
        break;
      default:
        break;
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFieldChange = (field, value) => {
    switch (field) {
      case 'guestName':
        setGuestName(value);
        if (touched.guestName) validateField('guestName', value);
        break;
      case 'contactPhone':
        const numericValue = value.replace(/[^0-9]/g, '');
        setContactPhone(numericValue);
        if (touched.contactPhone) validateField('contactPhone', numericValue);
        break;
      case 'contactEmail':
        setContactEmail(value);
        if (touched.contactEmail) validateField('contactEmail', value);
        break;
      case 'notes':
        setNotes(value);
        if (touched.notes) validateField('notes', value);
        break;
      default:
        break;
    }
  };

  const handleFieldBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    switch (field) {
      case 'guestName':
        validateField('guestName', guestName);
        break;
      case 'contactPhone':
        validateField('contactPhone', contactPhone);
        break;
      case 'contactEmail':
        validateField('contactEmail', contactEmail);
        break;
      case 'selectedRoom':
        validateField('selectedRoom', selectedRoom);
        break;
      case 'notes':
        validateField('notes', notes);
        break;
      default:
        break;
    }
  };

  const handleCheckIn = async () => {
    const allFieldsTouched = {
      guestName: true,
      contactPhone: true,
      contactEmail: true,
      selectedRoom: true,
      notes: true,
    };
    setTouched(allFieldsTouched);

    const isValid =
      validateField('guestName', guestName) &&
      validateField('contactPhone', contactPhone) &&
      validateField('contactEmail', contactEmail) &&
      validateField('selectedRoom', selectedRoom) &&
      validateField('notes', notes);

    if (!isValid) {
      Alert.alert("Error de validación", "Por favor corrige los errores en el formulario");
      return;
    }

    try {
      const uid = auth.currentUser?.uid || "";
      const roomRef = doc(db, "rooms", selectedRoom);

      await updateDoc(roomRef, {
        guestName: guestName.trim(),
        contactPhone: contactPhone,
        contactEmail: contactEmail.trim().toLowerCase(),
        notes: notes.trim(),
        status: "ocupado",
        checkInBy: uid,
        lastUpdated: new Date(),
      });

      const roomDoc = await getDoc(roomRef);
      const roomData = roomDoc.data();

      await addDoc(collection(db, "reservas"), {
        guestName: guestName.trim(),
        contactPhone,
        contactEmail: contactEmail.trim().toLowerCase(),
        notes: notes.trim(),
        roomNumber: String(roomData?.number || ""),
        roomType: roomData?.tipo || "",
        checkInDate: new Date(),
        checkOutDate: null,
        status: "activa",
        createdBy: uid,
      });

      setGuestName("");
      setSelectedRoom("");
      setContactPhone("");
      setContactEmail("");
      setNotes("");
      setErrors({});
      setTouched({});

      Alert.alert("Éxito", "Huésped asignado correctamente");
    } catch (error) {
      console.error("Error en check-in:", error);
      Alert.alert("Error", "No se pudo asignar el huésped");
    }
  };

  const handleStatusChange = async (room, newStatus) => {
    try {
      const uid = auth.currentUser?.uid || "";
      const updateData = {
        status: newStatus,
        lastUpdated: new Date(),
      };

      if (newStatus !== "ocupado") {
        updateData.guestName = "";
        updateData.contactPhone = "";
        updateData.contactEmail = "";
        updateData.notes = "";
      }

      if (userRole === "camarista" && newStatus === "limpieza")
        updateData.cleanedBy = uid;
      if (userRole === "mantenimiento" && newStatus === "mantenimiento")
        updateData.maintainedBy = uid;

      await updateDoc(doc(db, "rooms", room.id), updateData);
    } catch (error) {
      console.error("Error cambiando estado:", error);
      Alert.alert("Error", "No se pudo cambiar el estado");
    }
  };

  const handleCheckOut = async (room) => {
    Alert.alert(
      "Confirmar salida",
      `¿Deseas dar salida a ${room.guestName || "sin nombre"} de la habitación ${room.number}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Confirmar",
          onPress: async () => {
            try {
              const roomNumber = String(room.number || "").trim();
              const roomRef = doc(db, "rooms", room.id);

              await updateDoc(roomRef, {
                status: "libre",
                guestName: "",
                contactPhone: "",
                contactEmail: "",
                notes: "",
                checkInBy: "",
                lastUpdated: new Date(),
              });

              const reservasRef = collection(db, "reservas");
              const q = query(
                reservasRef,
                where("roomNumber", "==", roomNumber),
                where("status", "==", "activa")
              );
              const reservasSnap = await getDocs(q);
              if (!reservasSnap.empty) {
                const updatePromises = reservasSnap.docs.map((reservaDoc) =>
                  updateDoc(doc(db, "reservas", reservaDoc.id), {
                    status: "finalizada",
                    checkOutDate: new Date(),
                  })
                );
                await Promise.all(updatePromises);
              }
              Alert.alert("Salida registrada", `La habitación ${roomNumber} ha sido liberada correctamente.`);
            } catch (error) {
              console.error("Error al dar salida:", error);
              Alert.alert("Error", "Ocurrió un error al registrar la salida.");
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "libre": return "#16a34a";
      case "ocupado": return "#dc2626";
      case "limpieza": return "#d97706";
      case "mantenimiento": return "#7c3aed";
      default: return "#6b7280";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "libre": return "check-circle";
      case "ocupado": return "person";
      case "limpieza": return "cleaning-services";
      case "mantenimiento": return "build";
      default: return "help";
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case "libre": return "Disponible";
      case "ocupado": return "Ocupada";
      case "limpieza": return "En Limpieza";
      case "mantenimiento": return "Mantenimiento";
      default: return status;
    }
  };

  const forceRefresh = async () => {
    setRefreshing(true);
    try {
      const snap = await getDocs(collection(db, "rooms"));
      const roomsData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setRooms(roomsData);
    } catch (error) {
      console.error("Error forzando actualización:", error);
    } finally {
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    forceRefresh();
  };

  const filteredRooms = rooms.filter(room => {
    if (activeFilter === "todos") return true;
    return room.status === activeFilter;
  });

  const stats = {
    total: rooms.length,
    libre: rooms.filter(r => r.status === "libre").length,
    ocupado: rooms.filter(r => r.status === "ocupado").length,
    limpieza: rooms.filter(r => r.status === "limpieza").length,
    mantenimiento: rooms.filter(r => r.status === "mantenimiento").length,
  };

  const FilterButton = ({ title, value, icon }) => (
    <TouchableOpacity
      style={[
        styles.filterButton,
        activeFilter === value && styles.filterButtonActive
      ]}
      onPress={() => setActiveFilter(value)}
    >
      <MaterialIcons
        name={icon}
        size={16}
        color={activeFilter === value ? "#fff" : "#1e3a8a"}
      />
      <Text style={[
        styles.filterButtonText,
        activeFilter === value && styles.filterButtonTextActive
      ]}>
        {title}
      </Text>
    </TouchableOpacity>
  );

  const StatCard = ({ value, label, color, icon }) => (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: color + '20' }]}>
        <MaterialIcons name={icon} size={20} color={color} />
      </View>
      <Text style={[styles.statNumber, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1e3a8a" />
        <Text style={styles.loadingText}>Cargando habitaciones...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={['#1e3a8a']}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.headerTitle}>Gestión de Habitaciones</Text>
            <Text style={styles.headerSubtitle}>Hotel Palacio Cantón</Text>
          </View>
          <View style={styles.headerActions}>
            {hasManagerPermissions() && (
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => setShowRoomModal(true)}
              >
                <MaterialIcons name="add" size={24} color="#fff" />
              </TouchableOpacity>
            )}
            <MaterialIcons name="hotel" size={32} color="#fff" />
          </View>
        </View>
        <Text style={styles.roleText}>
          Rol: {userRole || "Cargando..."}
          {hasManagerPermissions() && " 👑"}
        </Text>
      </View>

      {/* Estado de conexión */}
      <View style={[
        styles.connectionStatus,
        { backgroundColor: isConnected ? "#dcfce7" : "#fee2e2" }
      ]}>
        <View style={styles.connectionInfo}>
          <Ionicons
            name={isConnected ? "wifi" : "wifi-off"}
            size={16}
            color={isConnected ? "#16a34a" : "#dc2626"}
          />
          <Text style={[
            styles.connectionText,
            { color: isConnected ? "#16a34a" : "#dc2626" }
          ]}>
            {isConnected ? "Conectado - Tiempo real" : "Sin conexión"}
          </Text>
        </View>
        <TouchableOpacity onPress={forceRefresh}>
          <Ionicons name="refresh" size={16} color="#1e3a8a" />
        </TouchableOpacity>
      </View>

      {/* Estadísticas */}
      <View style={styles.statsContainer}>
        <StatCard value={stats.libre} label="Disponibles" color="#16a34a" icon="check-circle" />
        <StatCard value={stats.ocupado} label="Ocupadas" color="#dc2626" icon="person" />
        <StatCard value={stats.limpieza} label="Limpieza" color="#d97706" icon="cleaning-services" />
        <StatCard value={stats.mantenimiento} label="Mantenimiento" color="#7c3aed" icon="build" />
      </View>

      {/* Formulario de Check-in - Ahora disponible para encargada también */}
      {(userRole === "recepcionista" || hasManagerPermissions()) && (
        <View style={styles.formSection}>
          <Text style={styles.sectionTitle}>Check-in de Huésped</Text>

          <View style={styles.formRow}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nombre Completo *</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.guestName && styles.inputError
                ]}
                placeholder="Nombre del huésped"
                value={guestName}
                onChangeText={(value) => handleFieldChange('guestName', value)}
                onBlur={() => handleFieldBlur('guestName')}
              />
              {errors.guestName && (
                <Text style={styles.errorText}>{errors.guestName}</Text>
              )}
            </View>
          </View>

          <View style={styles.formRow}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Teléfono *</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.contactPhone && styles.inputError
                ]}
                placeholder="10 dígitos"
                keyboardType="phone-pad"
                value={contactPhone}
                onChangeText={(value) => handleFieldChange('contactPhone', value)}
                onBlur={() => handleFieldBlur('contactPhone')}
                maxLength={10}
              />
              {errors.contactPhone && (
                <Text style={styles.errorText}>{errors.contactPhone}</Text>
              )}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email *</Text>
              <TextInput
                style={[
                  styles.input,
                  errors.contactEmail && styles.inputError
                ]}
                placeholder="correo@ejemplo.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={contactEmail}
                onChangeText={(value) => handleFieldChange('contactEmail', value)}
                onBlur={() => handleFieldBlur('contactEmail')}
              />
              {errors.contactEmail && (
                <Text style={styles.errorText}>{errors.contactEmail}</Text>
              )}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Notas</Text>
            <TextInput
              style={[
                styles.textArea,
                errors.notes && styles.inputError
              ]}
              placeholder="Notas adicionales (máximo 200 caracteres)"
              multiline
              numberOfLines={3}
              value={notes}
              onChangeText={(value) => handleFieldChange('notes', value)}
              onBlur={() => handleFieldBlur('notes')}
              maxLength={200}
            />
            <Text style={styles.charCount}>{notes.length}/200</Text>
            {errors.notes && (
              <Text style={styles.errorText}>{errors.notes}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Habitación *</Text>
            <View style={[
              styles.pickerContainer,
              errors.selectedRoom && styles.inputError
            ]}>
              <Picker
                selectedValue={selectedRoom}
                onValueChange={(value) => {
                  setSelectedRoom(value);
                  if (touched.selectedRoom) validateField('selectedRoom', value);
                }}
                onBlur={() => handleFieldBlur('selectedRoom')}
              >
                <Picker.Item label="Seleccionar habitación disponible" value="" />
                {rooms.filter((r) => r.status === "libre").map((r) => (
                  <Picker.Item
                    key={r.id}
                    label={`Habitación ${r.number} - ${r.tipo}`}
                    value={r.id}
                  />
                ))}
              </Picker>
            </View>
            {errors.selectedRoom && (
              <Text style={styles.errorText}>{errors.selectedRoom}</Text>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.submitButton,
              Object.keys(errors).length > 0 && styles.submitButtonDisabled
            ]}
            onPress={handleCheckIn}
            disabled={Object.keys(errors).length > 0}
          >
            <MaterialIcons name="person-add" size={20} color="#fff" />
            <Text style={styles.submitButtonText}>Asignar Huésped</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Filtros */}
      <View style={styles.filtersSection}>
        <View style={styles.filtersHeader}>
          <Text style={styles.sectionTitle}>Habitaciones</Text>
          {hasManagerPermissions() && (
            <TouchableOpacity
              style={styles.managerButton}
              onPress={() => setShowRoomModal(true)}
            >
              <MaterialIcons name="add" size={16} color="#1e3a8a" />
              <Text style={styles.managerButtonText}>Agregar Habitación</Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.filtersContainer}>
          <FilterButton title="Todas" value="todos" icon="list" />
          <FilterButton title="Disponibles" value="libre" icon="check-circle" />
          <FilterButton title="Ocupadas" value="ocupado" icon="person" />
          <FilterButton title="Limpieza" value="limpieza" icon="cleaning-services" />
          <FilterButton title="Mantenimiento" value="mantenimiento" icon="build" />
        </View>
      </View>

      {/* Lista de Habitaciones */}
      <View style={styles.roomsGrid}>
        {filteredRooms.map((room) => (
          <View key={room.id} style={[
            styles.roomCard,
            { borderLeftColor: getStatusColor(room.status) }
          ]}>
            <View style={styles.cardHeader}>
              <View style={styles.roomInfo}>
                <MaterialIcons
                  name={getStatusIcon(room.status)}
                  size={24}
                  color={getStatusColor(room.status)}
                />
                <View>
                  <Text style={styles.roomNumber}>Habitación {room.number}</Text>
                  <Text style={styles.roomType}>{room.tipo}</Text>
                </View>
              </View>
              <View style={styles.headerActions}>
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: getStatusColor(room.status) }
                ]}>
                  <Text style={styles.statusBadgeText}>
                    {getStatusLabel(room.status)}
                  </Text>
                </View>
                {hasManagerPermissions() && (
                  <View style={styles.managerActions}>
                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() => openEditRoomModal(room)}
                    >
                      <MaterialIcons name="edit" size={16} color="#1e3a8a" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.deleteButton}
                      onPress={() => handleDeleteRoom(room)}
                    >
                      <MaterialIcons name="delete" size={16} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.roomDetails}>
              <View style={styles.detailsRow}>
                <MaterialIcons name="bed" size={16} color="#6b7280" />
                <Text style={styles.detailText}>{room.cama}</Text>
                <MaterialIcons name="layers" size={16} color="#6b7280" />
                <Text style={styles.detailText}>Planta {room.planta}</Text>
              </View>

              {room.guestName ? (
                <View style={styles.guestSection}>
                  <View style={styles.guestInfo}>
                    <MaterialIcons name="person" size={16} color="#1e3a8a" />
                    <Text style={styles.guestName}>{room.guestName}</Text>
                  </View>
                  <Text style={styles.guestContact}>📞 {room.contactPhone}</Text>
                  <Text style={styles.guestContact}>✉️ {room.contactEmail}</Text>
                  {room.notes ? (
                    <Text style={styles.guestNotes}>📝 {room.notes}</Text>
                  ) : null}
                </View>
              ) : (
                <Text style={styles.noGuest}>Sin huésped asignado</Text>
              )}
            </View>

            <View style={styles.controlsSection}>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={room.status}
                  onValueChange={(v) => handleStatusChange(room, v)}
                  style={styles.picker}
                >
                  <Picker.Item label="Disponible" value="libre" />
                  <Picker.Item label="Ocupada" value="ocupado" />
                  <Picker.Item label="Limpieza" value="limpieza" />
                  <Picker.Item label="Mantenimiento" value="mantenimiento" />
                </Picker>
              </View>

              {room.status === "ocupado" && (
                <TouchableOpacity
                  style={styles.checkoutButton}
                  onPress={() => handleCheckOut(room)}
                >
                  <MaterialIcons name="logout" size={16} color="#fff" />
                  <Text style={styles.checkoutButtonText}>Check-out</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}
      </View>

      {filteredRooms.length === 0 && (
        <View style={styles.emptyState}>
          <MaterialIcons name="search-off" size={64} color="#d1d5db" />
          <Text style={styles.emptyTitle}>No hay habitaciones</Text>
          <Text style={styles.emptyText}>
            {activeFilter !== "todos"
              ? `No hay habitaciones con estado "${activeFilter}"`
              : "No se encontraron habitaciones"
            }
          </Text>
          {hasManagerPermissions() && (
            <TouchableOpacity
              style={styles.addRoomButton}
              onPress={() => setShowRoomModal(true)}
            >
              <MaterialIcons name="add" size={20} color="#fff" />
              <Text style={styles.addRoomButtonText}>Agregar Primera Habitación</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Modal para agregar/editar habitaciones */}
      <Modal
        visible={showRoomModal}
        animationType="slide"
        transparent={true}
        onRequestClose={closeRoomModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingRoom ? 'Editar Habitación' : 'Agregar Nueva Habitación'}
              </Text>
              <TouchableOpacity onPress={closeRoomModal}>
                <MaterialIcons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Número de Habitación *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: 101"
                  value={newRoomNumber}
                  onChangeText={setNewRoomNumber}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Tipo de Habitación</Text>
                <View style={styles.pickerContainer}>
                  <Picker
                    selectedValue={newRoomType}
                    onValueChange={setNewRoomType}
                  >
                    {roomTypes.map((type) => (
                      <Picker.Item key={type} label={type} value={type} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Planta</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={newRoomFloor}
                      onValueChange={setNewRoomFloor}
                    >
                      {floors.map((floor) => (
                        <Picker.Item key={floor} label={floor} value={floor} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Tipo de Cama</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={newRoomBed}
                      onValueChange={setNewRoomBed}
                    >
                      {bedTypes.map((bed) => (
                        <Picker.Item key={bed} label={bed} value={bed} />
                      ))}
                    </Picker>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={closeRoomModal}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={editingRoom ? handleEditRoom : handleAddRoom}
              >
                <MaterialIcons
                  name={editingRoom ? "save" : "add"}
                  size={20}
                  color="#fff"
                />
                <Text style={styles.saveButtonText}>
                  {editingRoom ? 'Guardar Cambios' : 'Agregar Habitación'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View style={styles.bottomSpace} />
    </ScrollView>
  );
}

const styles = {
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748b",
    fontSize: 16,
  },
  header: {
    backgroundColor: "#1e3a8a",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 8,
    borderRadius: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#dbeafe",
  },
  roleText: {
    fontSize: 12,
    color: "#93c5fd",
    fontWeight: '500',
  },
  connectionStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    margin: 20,
    marginBottom: 0,
    borderRadius: 12,
  },
  connectionInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  connectionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: "row",
    padding: 20,
    gap: 12,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
  },
  formSection: {
    backgroundColor: '#fff',
    margin: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  inputGroup: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    backgroundColor: '#f9fafb',
  },
  inputError: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    backgroundColor: '#f9fafb',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'right',
    marginTop: 4,
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
    marginTop: 4,
  },
  pickerContainer: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    overflow: 'hidden',
  },
  picker: {
    height: 44,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1e3a8a',
    padding: 16,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
  },
  submitButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  submitButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  filtersSection: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  filtersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  managerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bae6fd',
    gap: 4,
  },
  managerButtonText: {
    fontSize: 12,
    color: '#1e3a8a',
    fontWeight: '500',
  },
  filtersContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  filterButtonActive: {
    backgroundColor: '#1e3a8a',
    borderColor: '#1e3a8a',
  },
  filterButtonText: {
    fontSize: 12,
    color: '#1e3a8a',
    fontWeight: '500',
    marginLeft: 4,
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  roomsGrid: {
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 20,
  },
  roomCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    borderLeftWidth: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  managerActions: {
    flexDirection: 'row',
    gap: 4,
  },
  editButton: {
    padding: 6,
    backgroundColor: '#f0f9ff',
    borderRadius: 6,
  },
  deleteButton: {
    padding: 6,
    backgroundColor: '#fef2f2',
    borderRadius: 6,
  },
  roomInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  roomNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginLeft: 12,
  },
  roomType: {
    fontSize: 14,
    color: '#64748b',
    marginLeft: 12,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: 'bold',
  },
  roomDetails: {
    marginBottom: 16,
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailText: {
    fontSize: 14,
    color: '#6b7280',
    marginLeft: 6,
    marginRight: 16,
  },
  guestSection: {
    marginTop: 8,
  },
  guestInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  guestName: {
    fontSize: 14,
    color: '#1e3a8a',
    fontWeight: '500',
    marginLeft: 6,
  },
  guestContact: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 2,
  },
  guestNotes: {
    fontSize: 12,
    color: '#6b7280',
    fontStyle: 'italic',
    marginTop: 4,
  },
  noGuest: {
    fontSize: 14,
    color: '#9ca3af',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 8,
  },
  controlsSection: {
    gap: 8,
  },
  checkoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dc2626',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  checkoutButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
    marginHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#6b7280',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 20,
  },
  addRoomButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e3a8a',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    marginTop: 16,
  },
  addRoomButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  modalBody: {
    padding: 20,
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#64748b',
    fontWeight: '500',
  },
  saveButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1e3a8a',
    padding: 16,
    borderRadius: 8,
    gap: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  bottomSpace: {
    height: 20,
  },
};