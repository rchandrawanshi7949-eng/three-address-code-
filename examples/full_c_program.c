#include <stdio.h>
#define FACTOR 3

int multiply(int a, int b) {
    return a * b;
}

int main() {
    int x = 5, y = 10;
    int arr[] = {1, 2, 3};
    int total = 0;

    for (int i = 0; i < 3; i++) {
        total += arr[i];
    }

    int res = multiply(total, FACTOR) + (x > 0 ? y : 0);
    printf("Result = %d\n", res);
    return 0;
}
