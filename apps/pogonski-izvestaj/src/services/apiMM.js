// import { getAuthToken } from "@tis/api-client/apiFetch";
import { getMonthStartEnd } from "@tis/utils/helpers";
import { PAGE_SIZE } from "@tis/utils/constants";
import { apiFetch } from "@tis/api-client/apiFetch";

import { monthlyReportCommission } from "./monthlyReportCommission";
const API_URL = import.meta.env.VITE_BACKEND_URL;

// Vraca sve ispade/kvarove za izabrani mesec u godini - mesecni
export async function getT1ForMonth(month, year, commission = "0") {
  //   const token = getAuthToken();

  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecni?start_date=${firstDay}&end_date=${lastDay}&tipd=1&fup=all&komisija=${monthlyReportCommission(commission)}`;
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all reservations after date");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // console.log(dogadjaji, total);
    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      durationTotal: jsonResponse.duration_total ?? null,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching ispade i kvarove:", error.message);
    throw error;
  }
}

// Vraca sve ispade/kvarove za izabrani mesec u godini - mesecni
export async function getT1ForMonthForPagination(month, year, page, filter, commission = "0") {
  //   const token = getAuthToken();

  if (!filter) {
    filter = "all";
  }

  if (!page) {
    page = 1; // Podrazumevana stranica
  }

  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecnip?start_date=${firstDay}&end_date=${lastDay}&tipd=1&page_size=${PAGE_SIZE}&page_id=${page}&fup=${filter}&komisija=${monthlyReportCommission(commission)}`;
    // console.log(url);
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all reservations after date");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching ispade i kvarove:", error.message);
    throw error;
  }
}

// Vraca sve ispade/kvarove za izabrani mesec u godini - mesecni bez paginacije
export async function getT1ForMonthFilter(month, year, filter, commission = "0") {
  //   const token = getAuthToken();

  if (!filter) {
    filter = "all";
  }


  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecni?start_date=${firstDay}&end_date=${lastDay}&tipd=1&fup=${filter}&komisija=${monthlyReportCommission(commission)}`;
    // console.log(url);
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all reservations after date");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      durationTotal: jsonResponse.duration_total ?? null,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching ispade i kvarove:", error.message);
    throw error;
  }
}


// Vraca sva iskljucenja za izabrani mesec u godini - mesecni
export async function getT2ForMonthForPagination(month, year, page, filter, commission = "0") {
  if (!filter) {
    filter = "all";
  }

  if (!page) {
    page = 1; // Podrazumevana stranica
  }

  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecnip?start_date=${firstDay}&end_date=${lastDay}&tipd=2&page_size=${PAGE_SIZE}&page_id=${page}&fup=${filter}&komisija=${monthlyReportCommission(commission)}`;
    // console.log(url);
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all reservations after date");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching ispade i kvarove:", error.message);
    throw error;
  }
}

// Vraca sva iskljucenja/ukljucenja za izabrani mesec u godini - mesecni bez paginacije
export async function getT2ForMonthFilter(month, year, filter, commission = "0") {
  //   const token = getAuthToken();

  if (!filter) {
    filter = "all";
  }


  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecni?start_date=${firstDay}&end_date=${lastDay}&tipd=2&fup=${filter}&komisija=${monthlyReportCommission(commission)}`;
    // console.log(url);
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all reservations after date");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      durationTotal: jsonResponse.duration_total ?? null,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching ispade i kvarove:", error.message);
    throw error;
  }
}


// Vraca sve duze ispade/kvarove za izabrani mesec u godini - mesecni
export async function getT3ForMonthForPagination(month, year, page, filter, commission = "0") {
  if (!filter) {
    filter = "all";
  }

  if (!page) {
    page = 1; // Podrazumevana stranica
  }

  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecnip?start_date=${firstDay}&end_date=${lastDay}&tipd=3&page_size=${PAGE_SIZE}&page_id=${page}&fup=${filter}&komisija=${monthlyReportCommission(commission)}`;
    // console.log(url);
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all reservations after date");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching ispade i kvarove:", error.message);
    throw error;
  }
}

// Vraca sve duze kvarove za izabrani mesec u godini - mesecni bez paginacije
export async function getT3ForMonthFilter(month, year, filter, commission = "0") {
  //   const token = getAuthToken();

  if (!filter) {
    filter = "all";
  }


  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecni?start_date=${firstDay}&end_date=${lastDay}&tipd=3&fup=${filter}&komisija=${monthlyReportCommission(commission)}`;
    // console.log(url);
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all reservations after date");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      durationTotal: jsonResponse.duration_total ?? null,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching ispade i kvarove:", error.message);
    throw error;
  }
}


// Vraca sve duze ispade/kvarove za izabrani mesec u godini - mesecni
export async function getT4ForMonthForPagination(month, year, page, commission = "0") {
  if (!page) {
    page = 1; // Podrazumevana stranica
  }

  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecnit4p?start_date=${firstDay}&end_date=${lastDay}&tipd=3&page_size=${PAGE_SIZE}&page_id=${page}&komisija=${monthlyReportCommission(commission)}`;
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all duze ispade/kvarove");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching duze ispade/kvarove:", error.message);
    throw error;
  }
}

// Vraca sve problematike mreze za izabrani mesec u godini bez paginacije- mesecni
export async function getT4ForMonthFilter(month, year, commission = "0") {

  const { firstDay, lastDay } = getMonthStartEnd(month, year);

  // console.log(firstDay, lastDay);
  try {
    const url = `${API_URL}/mesecnit4?start_date=${firstDay}&end_date=${lastDay}&tipd=3&komisija=${monthlyReportCommission(commission)}`;
    /*const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // Authorization: "Bearer " + token,
      },
      credentials: "include",
    });*/
    const res = await apiFetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

    if (!res.ok) {
      throw new Error("Failed getting all duze ispade/kvarove");
    }

    // Parsirajte JSON odgovor
    const jsonResponse = await res.json();

    // Ako je odgovor prazan objekat {}, vrati prazan niz []
    if (!jsonResponse || Object.keys(jsonResponse).length === 0) {
      return {
        data: [],
        count: 0,
      };
    }

    // Proverite da li postoji polje "prekidik" i "total"
    const dogadjaji = jsonResponse.dogadjaji || []; // Ako nema rezervacija, postavi praznu listu
    const total = jsonResponse.total ? parseInt(jsonResponse.total, 10) : 0;

    // Vratite rezultat kao objekat
    return {
      data: dogadjaji,
      count: total, // Osiguranje da je broj
    };
  } catch (error) {
    // console.log("catch")
    console.error("Error fetching duze ispade/kvarove:", error.message);
    throw error;
  }
}
