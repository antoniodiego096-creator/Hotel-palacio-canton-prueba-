import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Dimensions,
} from "react-native";
import { db } from "../../../firebase/config";
import { collection, onSnapshot, query, orderBy, where } from "firebase/firestore";
import { MaterialIcons } from "@expo/vector-icons";

const { width } = Dimensions.get('window');

export default function ReservasScreen() {
  const [reservas, setReservas] = useState<any[]>([]);
  const [filteredReservas, setFilteredReservas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    loadReservas();
  }, []);

  useEffect(() => {
    filterReservas();
  }, [reservas, searchQuery, statusFilter]);

  const loadReservas = () => {
    const q = query(collection(db, "reservas"), orderBy("checkInDate", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        checkInDate: d.data().checkInDate,
        checkOutDate: d.data().checkOutDate
      }));
      setReservas(data);
      setLoading(false);
      setRefreshing(false);
    });
    return unsub;
  };

  const filterReservas = () => {
    let filtered = reservas;

    // Filtro por búsqueda
    if (searchQuery) {
      filtered = filtered.filter(r =>
        r.guestName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.roomNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.contactEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.contactPhone?.includes(searchQuery) ||
        r.notes?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filtro por estado
    if (statusFilter !== "all") {
      filtered = filtered.filter(r => r.status === statusFilter);
    }

    setFilteredReservas(filtered);
  };

  const onRefresh = () => {
    setRefreshing(true);
    // La suscripción onSnapshot ya actualiza automáticamente
    setTimeout(() => setRefreshing(false), 1000);
  };

  const formatDate = (dateObj: any) => {
    if (!dateObj?.seconds) return "-";
    const date = new Date(dateObj.seconds * 1000);
    return date.toLocaleString("es-MX", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getStatusInfo = (status: string) => {
    switch (status) {
      case "activa":
        return { color: "#0288d1", icon: "event-available", label: "Activa", bgColor: "#e3f2fd" };
      case "finalizada":
        return { color: "#388e3c", icon: "check-circle", label: "Finalizada", bgColor: "#e8f5e8" };
      case "cancelada":
        return { color: "#e53935", icon: "cancel", label: "Cancelada", bgColor: "#ffebee" };
      case "ocupado":
        return { color: "#ff9800", icon: "person", label: "Ocupado", bgColor: "#fff3e0" };
      default:
        return { color: "#757575", icon: "help", label: "Sin estado", bgColor: "#f5f5f5" };
    }
  };

  const getStats = () => {
    const total = reservas.length;
    const activas = reservas.filter(r => r.status === "activa").length;
    const finalizadas = reservas.filter(r => r.status === "finalizada").length;
    const canceladas = reservas.filter(r => r.status === "cancelada").length;

    return { total, activas, finalizadas, canceladas };
  };

  const stats = getStats();

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#00796b" />
        <Text style={styles.loaderText}>Cargando reservas...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.header}>📋 Gestión de Reservas</Text>

      {/* Estadísticas Rápidas */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statNumber}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={[styles.statItem, { backgroundColor: "#e3f2fd" }]}>
          <Text style={[styles.statNumber, { color: "#0288d1" }]}>{stats.activas}</Text>
          <Text style={styles.statLabel}>Activas</Text>
        </View>
        <View style={[styles.statItem, { backgroundColor: "#e8f5e8" }]}>
          <Text style={[styles.statNumber, { color: "#388e3c" }]}>{stats.finalizadas}</Text>
          <Text style={styles.statLabel}>Finalizadas</Text>
        </View>
        <View style={[styles.statItem, { backgroundColor: "#ffebee" }]}>
          <Text style={[styles.statNumber, { color: "#e53935" }]}>{stats.canceladas}</Text>
          <Text style={styles.statLabel}>Canceladas</Text>
        </View>
      </View>

      {/* Barra de Búsqueda y Filtros */}
      <View style={styles.searchSection}>
        <View style={styles.searchContainer}>
          <MaterialIcons name="search" size={20} color="#666" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar por huésped, habitación, email, teléfono, notas..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <MaterialIcons name="clear" size={20} color="#666" />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowFilters(!showFilters)}
        >
          <MaterialIcons name="filter-list" size={20} color="#00796b" />
          <Text style={styles.filterButtonText}>Filtros</Text>
        </TouchableOpacity>
      </View>

      {/* Filtros Desplegables */}
      {showFilters && (
        <View style={styles.filtersContainer}>
          <Text style={styles.filtersTitle}>Filtrar por estado:</Text>
          <View style={styles.filtersRow}>
            {["all", "activa", "finalizada", "cancelada"].map(status => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.filterChip,
                  statusFilter === status && styles.filterChipActive
                ]}
                onPress={() => setStatusFilter(status)}
              >
                <Text style={[
                  styles.filterChipText,
                  statusFilter === status && styles.filterChipTextActive
                ]}>
                  {status === "all" ? "Todos" : getStatusInfo(status).label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Contador de Resultados */}
      <View style={styles.resultsInfo}>
        <Text style={styles.resultsText}>
          {filteredReservas.length} de {reservas.length} reservas
          {searchQuery && ` para "${searchQuery}"`}
          {statusFilter !== "all" && ` - Estado: ${getStatusInfo(statusFilter).label}`}
        </Text>
      </View>

      {/* Lista de Reservas */}
      {filteredReservas.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialIcons name="event-busy" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No se encontraron reservas</Text>
          <Text style={styles.emptyText}>
            {searchQuery || statusFilter !== "all"
              ? "Intenta con otros términos de búsqueda o filtros"
              : "No hay reservas registradas en el sistema"
            }
          </Text>
        </View>
      ) : (
        filteredReservas.map((r) => {
          const { color, icon, label, bgColor } = getStatusInfo(r.status);
          const isActive = r.status === "activa";

          return (
            <View key={r.id} style={[styles.card, { borderLeftColor: color }]}>
              {/* Header con Estado */}
              <View style={[styles.cardHeader, { backgroundColor: bgColor }]}>
                <View style={styles.statusSection}>
                  <MaterialIcons name={icon} size={22} color={color} />
                  <Text style={[styles.statusText, { color }]}>{label}</Text>
                </View>
                {isActive && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>ACTIVA</Text>
                  </View>
                )}
              </View>

              {/* Información Principal */}
              <View style={styles.cardBody}>
                <View style={styles.guestSection}>
                  <MaterialIcons name="person" size={20} color="#00796b" />
                  <Text style={styles.guestName}>{r.guestName || "Huésped no especificado"}</Text>
                </View>

                {/* Información de Contacto */}
                <View style={styles.contactSection}>
                  <View style={styles.contactRow}>
                    {r.contactPhone && (
                      <View style={styles.contactItem}>
                        <MaterialIcons name="phone" size={16} color="#666" />
                        <Text style={styles.contactText}>{r.contactPhone}</Text>
                      </View>
                    )}
                    {r.contactEmail && (
                      <View style={styles.contactItem}>
                        <MaterialIcons name="email" size={16} color="#666" />
                        <Text style={styles.contactText}>{r.contactEmail}</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.detailsGrid}>
                  <View style={styles.detailItem}>
                    <MaterialIcons name="hotel" size={16} color="#666" />
                    <Text style={styles.detailText}>
                      Hab. {r.roomNumber || "—"}
                    </Text>
                  </View>
                  <View style={styles.detailItem}>
                    <MaterialIcons name="category" size={16} color="#666" />
                    <Text style={styles.detailText}>
                      {r.roomType || "No especificado"}
                    </Text>
                  </View>
                </View>

                {/* Fechas */}
                <View style={styles.dateSection}>
                  <View style={styles.dateItem}>
                    <MaterialIcons name="login" size={16} color="#4caf50" />
                    <View>
                      <Text style={styles.dateLabel}>Check-in</Text>
                      <Text style={styles.dateValue}>{formatDate(r.checkInDate)}</Text>
                    </View>
                  </View>
                  <View style={styles.dateItem}>
                    <MaterialIcons name="logout" size={16} color="#f44336" />
                    <View>
                      <Text style={styles.dateLabel}>Check-out</Text>
                      <Text style={styles.dateValue}>
                        {r.checkOutDate ? formatDate(r.checkOutDate) : "—"}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Información del Usuario que Creó la Reserva */}
                {r.createdBy && (
                  <View style={styles.userSection}>
                    <MaterialIcons name="person-pin" size={14} color="#666" />
                    <Text style={styles.userText}>
                      Creado por: {r.createdBy}
                    </Text>
                  </View>
                )}

                {/* Notas */}
                {r.notes && (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesTitle}>📝 Notas adicionales</Text>
                    <Text style={styles.notesText}>{r.notes}</Text>
                  </View>
                )}

                {/* Información de Duración */}
                {r.checkInDate && !r.checkOutDate && (
                  <View style={styles.durationSection}>
                    <MaterialIcons name="schedule" size={14} color="#ff9800" />
                    <Text style={styles.durationText}>
                      En curso desde {formatDate(r.checkInDate)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          );
        })
      )}

      {/* Pie de página */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          💡 Mantén pulsado y desliza hacia abajo para actualizar
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    padding: 16
  },
  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8f9fa",
  },
  loaderText: {
    color: "#00796b",
    marginTop: 10,
    fontSize: 16
  },
  header: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
    color: "#004d40",
  },
  // Estadísticas
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statItem: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    marginHorizontal: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#00796b",
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  // Búsqueda y Filtros
  searchSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 12,
    marginRight: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    padding: 12,
    fontSize: 16,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  filterButtonText: {
    marginLeft: 6,
    color: "#00796b",
    fontWeight: "600",
  },
  filtersContainer: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  filtersTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 12,
  },
  filtersRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  filterChip: {
    backgroundColor: "#f5f5f5",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  filterChipActive: {
    backgroundColor: "#00796b",
  },
  filterChipText: {
    fontSize: 12,
    color: "#666",
    fontWeight: "500",
  },
  filterChipTextActive: {
    color: "#fff",
  },
  resultsInfo: {
    marginBottom: 16,
  },
  resultsText: {
    fontSize: 14,
    color: "#666",
    fontStyle: "italic",
  },
  // Tarjetas de Reservas
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    marginBottom: 16,
    borderLeftWidth: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  statusSection: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusText: {
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8,
  },
  badge: {
    backgroundColor: "#ff9800",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
  },
  cardBody: {
    padding: 16,
  },
  guestSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  guestName: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#004d40",
    marginLeft: 8,
  },
  contactSection: {
    marginBottom: 12,
  },
  contactRow: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 16,
    marginBottom: 4,
  },
  contactText: {
    fontSize: 14,
    color: "#666",
    marginLeft: 6,
  },
  detailsGrid: {
    flexDirection: "row",
    marginBottom: 12,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 16,
  },
  detailText: {
    fontSize: 14,
    color: "#666",
    marginLeft: 6,
  },
  dateSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  dateItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  dateLabel: {
    fontSize: 12,
    color: "#999",
    marginBottom: 2,
  },
  dateValue: {
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  userSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  userText: {
    fontSize: 12,
    color: "#666",
    marginLeft: 6,
    fontStyle: "italic",
  },
  durationSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  durationText: {
    fontSize: 12,
    color: "#ff9800",
    marginLeft: 6,
    fontStyle: "italic",
  },
  notesBox: {
    backgroundColor: "#f8f9fa",
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: "#00796b",
    marginTop: 8,
  },
  notesTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#00796b",
    marginBottom: 4,
  },
  notesText: {
    fontSize: 13,
    color: "#555",
    lineHeight: 18,
  },
  // Estados vacíos
  emptyState: {
    alignItems: "center",
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#666",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    lineHeight: 20,
  },
  footer: {
    alignItems: "center",
    padding: 20,
  },
  footerText: {
    fontSize: 12,
    color: "#999",
    fontStyle: "italic",
  },
});