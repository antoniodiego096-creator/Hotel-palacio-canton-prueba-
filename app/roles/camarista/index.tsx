import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";

export default function HomeCamarista() {
  return (
    <View style={styles.container}>
      <Image
        source={require("../../../assets/images/hotel-icon.png")}
        style={styles.image}
      />
      <Text style={styles.title}>Bienvenido(a)</Text>
      <Text style={styles.subtitle}>Panel del Camarista</Text>
      <Text style={styles.text}>
        Desde aquí puedes ver las habitaciones asignadas, registrar limpiezas y
        administrar tu inventario.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#eef2f3",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  image: { width: 120, height: 120, marginBottom: 20 },
  title: { fontSize: 26, fontWeight: "bold", color: "#004d40" },
  subtitle: { fontSize: 18, color: "#00796b", marginBottom: 10 },
  text: { textAlign: "center", color: "#555", fontSize: 15 },
});
