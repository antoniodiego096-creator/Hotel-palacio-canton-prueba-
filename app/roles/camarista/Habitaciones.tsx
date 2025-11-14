import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Platform,
  RefreshControl,
  Dimensions,
  ActivityIndicator,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { db, auth } from "../../../firebase/config";
import { collection, doc, getDocs, updateDoc, query, orderBy, onSnapshot } from "firebase/firestore";

const { width } = Dimensions.get('window');

export default function HomeCamarista() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [filteredRooms, setFilteredRooms] = useState<any[]>([]);
  const [reportText, setReportText] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("prioridad");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeReportRoom, setActiveReportRoom] = useState<string | null>(null);

  const loadRooms = async () => {
    try {
      const q = query(collection(db, "rooms"), orderBy("number"));
      const snap = await getDocs(q);
      const roomsData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setRooms(roomsData);
      filterRooms(roomsData, filter, searchQuery);
    } catch (error) {
      console.error("Error cargando habitaciones:", error);
      Alert.alert("Error", "No se pudieron cargar las habitaciones");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRooms();

    const unsubscribe = onSnapshot(collection(db, "rooms"), () => {
      loadRooms();
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    filterRooms(rooms, filter, searchQuery);
  }, [filter, searchQuery, rooms]);

  const filterRooms = (roomsList: any[], currentFilter: string, query: string) => {
    let filtered = roomsList.filter(room => room.status !== "mantenimiento");

    switch (currentFilter) {
      case "prioridad":
        filtered = roomsList.filter(room =>
          room.status === "ocupado" || room.status === "limpieza"
        );
        break;
      case "limpieza":
        filtered = roomsList.filter(room => room.status === "limpieza");
        break;
      case "ocupado":
        filtered = roomsList.filter(room => room.status === "ocupado");
        break;
      case "libre":
        filtered = roomsList.filter(room => room.status === "libre");
        break;
      default:
        break;
    }

    if (query) {
      filtered = filtered.filter(room =>
        room.number.toLowerCase().includes(query.toLowerCase()) ||
        room.guestName?.toLowerCase().includes(query.toLowerCase()) ||
        room.tipo?.toLowerCase().includes(query.toLowerCase())
      );
    }

    setFilteredRooms(filtered);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadRooms().then(() => setRefreshing(false));
  };

  const handleStatusChange = async (room: any, newStatus: string) => {
    try {
      const uid = auth.currentUser?.uid || "";
      const updateData: any = {
        status: newStatus,
        lastUpdated: new Date(),
        updatedBy: uid
      };

      if (newStatus === "limpieza") {
        updateData.cleanedBy = uid;
        updateData.cleaningStartTime = new Date();
        updateData.maintenanceReport = "";
      } else if (newStatus === "libre") {
        updateData.cleaningEndTime = new Date();
      }

      await updateDoc(doc(db, "rooms", room.id), updateData);
      Alert.alert("Éxito", `Habitación ${room.number} actualizada a ${getStatusLabel(newStatus)}`);
    } catch (error) {
      console.error("Error cambiando estado:", error);
      Alert.alert("Error", "No se pudo cambiar el estado");
    }
  };

  const handleReport = async (roomId: string, roomNumber: string) => {
    if (!reportText.trim()) {
      Alert.alert("Error", "El reporte no puede estar vacío");
      return;
    }

    try {
      await updateDoc(doc(db, "rooms", roomId), {
        maintenanceReport: reportText,
        lastMaintenanceReport: new Date(),
        reportedBy: auth.currentUser?.uid || ""
      });
      setReportText("");
      setActiveReportRoom(null);
      Alert.alert("Éxito", `Reporte guardado para habitación ${roomNumber}`);
    } catch (error) {
      console.error("Error guardando reporte:", error);
      Alert.alert("Error", "No se pudo guardar el reporte");
    }
  };

  const handleCompleteCleaning = async (room: any) => {
    Alert.alert(
      "Limpieza Completada",
      `¿Marcar habitación ${room.number} como limpia y disponible?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Confirmar",
          onPress: async () => {
            try {
              const uid = auth.currentUser?.uid || "";
              await updateDoc(doc(db, "rooms", room.id), {
                status: "libre",
                cleanedBy: uid,
                cleaningEndTime: new Date(),
                lastUpdated: new Date(),
                updatedBy: uid
              });
              Alert.alert("¡Excelente!", `Habitación ${room.number} marcada como limpia`);
            } catch (error) {
              console.error("Error completando limpieza:", error);
              Alert.alert("Error", "No se pudo completar la limpieza");
            }
          },
        },
      ]
    );
  };

  const handleStartCleaning = async (room: any) => {
    Alert.alert(
      "Iniciar Limpieza",
      `¿Iniciar limpieza de la habitación ${room.number}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Confirmar",
          onPress: async () => {
            try {
              const uid = auth.currentUser?.uid || "";
              await updateDoc(doc(db, "rooms", room.id), {
                status: "limpieza",
                cleanedBy: uid,
                cleaningStartTime: new Date(),
                lastUpdated: new Date(),
                updatedBy: uid,
                maintenanceReport: ""
              });
              Alert.alert("Limpieza Iniciada", `Habitación ${room.number} en proceso de limpieza`);
            } catch (error) {
              console.error("Error iniciando limpieza:", error);
              Alert.alert("Error", "No se pudo iniciar la limpieza");
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "libre": return "#16a34a";
      case "ocupado": return "#dc2626";
      case "limpieza": return "#d97706";
      case "mantenimiento": return "#7c3aed";
      default: return "#6b7280";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "libre": return "check-circle";
      case "ocupado": return "person";
      case "limpieza": return "cleaning-services";
      case "mantenimiento": return "build";
      default: return "help";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "libre": return "Disponible";
      case "ocupado": return "Por Limpiar";
      case "limpieza": return "En Limpieza";
      case "mantenimiento": return "Mantenimiento";
      default: return status;
    }
  };

  const stats = {
    total: rooms.filter(r => r.status !== "mantenimiento").length,
    enLimpieza: rooms.filter(r => r.status === "limpieza").length,
    ocupadas: rooms.filter(r => r.status === "ocupado").length,
    disponibles: rooms.filter(r => r.status === "libre").length,
  };

  const FilterButton = ({ title, value, icon }: any) => (
    <TouchableOpacity
      style={[
        styles.filterButton,
        filter === value && styles.filterButtonActive
      ]}
      onPress={() => setFilter(value)}
    >
      <MaterialIcons
        name={icon}
        size={16}
        color={filter === value ? "#fff" : "#1e3a8a"}
      />
      <Text style={[
        styles.filterButtonText,
        filter === value && styles.filterButtonTextActive
      ]}>
        {title}
      </Text>
    </TouchableOpacity>
  );

  const StatCard = ({ value, label, color, icon }: any) => (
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
            <Text style={styles.headerTitle}>Panel de Limpieza</Text>
            <Text style={styles.headerSubtitle}>Gestión de habitaciones asignadas</Text>
          </View>
          <MaterialIcons name="cleaning-services" size={32} color="#fff" />
        </View>
      </View>

      {/* Estadísticas */}
      <View style={styles.statsContainer}>
        <StatCard value={stats.ocupadas} label="Por Limpiar" color="#dc2626" icon="hotel" />
        <StatCard value={stats.enLimpieza} label="En Limpieza" color="#d97706" icon="cleaning-services" />
        <StatCard value={stats.disponibles} label="Disponibles" color="#16a34a" icon="check-circle" />
        <StatCard value={stats.total} label="Total" color="#1e3a8a" icon="bed" />
      </View>

      {/* Barra de Búsqueda */}
      <View style={styles.searchSection}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#6b7280" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar habitación o huésped..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={20} color="#6b7280" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Filtros */}
      <View style={styles.filtersContainer}>
        <FilterButton title="Prioridad" value="prioridad" icon="priority-high" />
        <FilterButton title="Limpieza" value="limpieza" icon="cleaning-services" />
        <FilterButton title="Por Limpiar" value="ocupado" icon="hotel" />
        <FilterButton title="Disponibles" value="libre" icon="check-circle" />
      </View>

      {/* Contador */}
      <View style={styles.resultsInfo}>
        <Text style={styles.resultsText}>
          {filteredRooms.length} habitaciones {filter !== "todos" && `en ${filter}`}
        </Text>
      </View>

      {/* Lista de Habitaciones */}
      <View style={styles.roomsList}>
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
              <View style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(room.status) }
              ]}>
                <Text style={styles.statusBadgeText}>
                  {getStatusLabel(room.status)}
                </Text>
              </View>
            </View>

            <View style={styles.roomDetails}>
              <View style={styles.detailsRow}>
                <MaterialIcons name="bed" size={16} color="#6b7280" />
                <Text style={styles.detailText}>{room.cama}</Text>
                <MaterialIcons name="layers" size={16} color="#6b7280" style={styles.detailIcon} />
                <Text style={styles.detailText}>Planta {room.planta}</Text>
              </View>

              {room.guestName && (
                <View style={styles.guestInfo}>
                  <MaterialIcons name="person" size={16} color="#1e3a8a" />
                  <Text style={styles.guestName}>{room.guestName}</Text>
                </View>
              )}

              {room.maintenanceReport && (
                <View style={styles.reportBox}>
                  <Text style={styles.reportTitle}>Observaciones anteriores:</Text>
                  <Text style={styles.reportText}>{room.maintenanceReport}</Text>
                </View>
              )}
            </View>

            {/* Controles */}
            <View style={styles.controlsSection}>
              {room.status === "ocupado" && (
                <TouchableOpacity
                  style={styles.startCleaningButton}
                  onPress={() => handleStartCleaning(room)}
                >
                  <MaterialIcons name="cleaning-services" size={18} color="#fff" />
                  <Text style={styles.startCleaningButtonText}>Iniciar Limpieza</Text>
                </TouchableOpacity>
              )}

              {room.status === "limpieza" && (
                <>
                  <View style={styles.statusPickerContainer}>
                    <Picker
                      selectedValue={room.status}
                      onValueChange={(v) => handleStatusChange(room, v)}
                      style={styles.picker}
                    >
                      <Picker.Item label="En Limpieza" value="limpieza" />
                      <Picker.Item label="Disponible" value="libre" />
                    </Picker>
                  </View>
                  <TouchableOpacity
                    style={styles.completeButton}
                    onPress={() => handleCompleteCleaning(room)}
                  >
                    <MaterialIcons name="check-circle" size={18} color="#fff" />
                    <Text style={styles.completeButtonText}>Marcar como Limpia</Text>
                  </TouchableOpacity>
                </>
              )}

              {room.status === "libre" && (
                <View style={styles.statusPickerContainer}>
                  <Picker
                    selectedValue={room.status}
                    onValueChange={(v) => handleStatusChange(room, v)}
                    style={styles.picker}
                  >
                    <Picker.Item label="Disponible" value="libre" />
                    <Picker.Item label="En Limpieza" value="limpieza" />
                  </Picker>
                </View>
              )}

              {/* Reporte */}
              <TouchableOpacity
                style={styles.reportToggle}
                onPress={() => setActiveReportRoom(activeReportRoom === room.id ? null : room.id)}
              >
                <MaterialIcons
                  name="assignment"
                  size={18}
                  color="#1e3a8a"
                />
                <Text style={styles.reportToggleText}>
                  {activeReportRoom === room.id ? 'Ocultar' : 'Agregar'} Observaciones
                </Text>
              </TouchableOpacity>

              {activeReportRoom === room.id && (
                <View style={styles.reportSection}>
                  <TextInput
                    placeholder="Escribe observaciones de limpieza..."
                    value={reportText}
                    onChangeText={setReportText}
                    style={styles.reportInput}
                    multiline
                    numberOfLines={3}
                  />
                  <TouchableOpacity
                    style={styles.reportButton}
                    onPress={() => handleReport(room.id, room.number)}
                  >
                    <MaterialIcons name="save" size={18} color="#fff" />
                    <Text style={styles.reportButtonText}>Guardar Observaciones</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        ))}
      </View>

      {filteredRooms.length === 0 && (
        <View style={styles.emptyState}>
          <MaterialIcons name="cleaning-services" size={64} color="#d1d5db" />
          <Text style={styles.emptyTitle}>No hay habitaciones para mostrar</Text>
          <Text style={styles.emptyText}>
            {searchQuery
              ? "No se encontraron habitaciones con la búsqueda actual"
              : "La recepción asignará habitaciones para limpieza"
            }
          </Text>
        </View>
      )}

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
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  searchSection: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    padding: 16,
    fontSize: 16,
  },
  filtersContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  filterButtonActive: {
    backgroundColor: "#1e3a8a",
    borderColor: "#1e3a8a",
  },
  filterButtonText: {
    fontSize: 12,
    color: "#1e3a8a",
    fontWeight: "500",
    marginLeft: 4,
  },
  filterButtonTextActive: {
    color: "#fff",
  },
  resultsInfo: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  resultsText: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: '500',
  },
  roomsList: {
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 20,
  },
  roomCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    borderLeftWidth: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  roomInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  roomNumber: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1e293b",
    marginLeft: 12,
  },
  roomType: {
    fontSize: 14,
    color: "#64748b",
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
    color: "#fff",
    fontWeight: "bold",
  },
  roomDetails: {
    marginBottom: 16,
  },
  detailsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    color: "#6b7280",
    marginLeft: 6,
    marginRight: 16,
  },
  detailIcon: {
    marginLeft: 16,
  },
  guestInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  guestName: {
    fontSize: 14,
    color: "#1e3a8a",
    fontWeight: '500',
    marginLeft: 6,
  },
  reportBox: {
    backgroundColor: "#f8fafc",
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#1e3a8a",
  },
  reportTitle: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#1e3a8a",
    marginBottom: 4,
  },
  reportText: {
    fontSize: 12,
    color: "#4b5563",
    lineHeight: 16,
  },
  controlsSection: {
    gap: 12,
  },
  statusPickerContainer: {
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    overflow: 'hidden',
  },
  picker: {
    height: 44,
  },
  startCleaningButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#d97706",
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  startCleaningButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
  },
  completeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#16a34a",
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  completeButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
  },
  reportToggle: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    gap: 8,
  },
  reportToggleText: {
    color: "#1e3a8a",
    fontWeight: "500",
    fontSize: 14,
  },
  reportSection: {
    gap: 8,
  },
  reportInput: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    textAlignVertical: "top",
    minHeight: 80,
    backgroundColor: '#f9fafb',
  },
  reportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0288d1",
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  reportButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
  },
  emptyState: {
    alignItems: "center",
    padding: 40,
    marginHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#6b7280",
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#9ca3af",
    textAlign: "center",
    lineHeight: 20,
  },
  bottomSpace: {
    height: 20,
  },
};