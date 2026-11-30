package ro.bibliotech.dto;

/** Un interval de programare: time = „HH:mm”, free = locuri ramase, available = poate fi ales. */
public record SlotDto(String time, int free, boolean available) {
}
